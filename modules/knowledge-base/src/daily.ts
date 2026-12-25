/** The module's part of the daily job: review notices and unused files. */
import type { ScheduledTask, TaskContext } from '@platform/core';
import { groupMembers, groupPermissions, organizations, users } from '@platform/db';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import { manifest } from './manifest.js';
import { articles } from './schema.js';
import { removeUnusedFiles, today } from './store.js';

const WORDS = {
  en: { subject: 'Knowledge Base articles to review', text: 'These articles are due for review:' },
  es: { subject: 'Artículos de la base de conocimiento por revisar', text: 'A estos artículos les toca revisión:' },
};

export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run({ db, orgId, sendMail }: TaskContext) {
    await removeUnusedFiles(db, orgId);

    const due = await db
      .select({ id: articles.id, title: articles.title, author: articles.author, updatedBy: articles.updatedBy })
      .from(articles)
      .where(and(
        eq(articles.orgId, orgId), eq(articles.status, 'published'), isNull(articles.deletedAt),
        eq(articles.reviewNotified, false), lte(articles.reviewDue, await today(db, orgId)),
      ));
    if (!due.length) return;

    // Whoever last touched it, if they can still publish; otherwise every administrator.
    const publishers = await db
      .select({ email: users.email })
      .from(users)
      // Permissions come from the groups; an account in none has what its role gives.
      .where(and(eq(users.orgId, orgId), eq(users.active, true), sql`(
        exists (select 1 from ${groupMembers} join ${groupPermissions} on ${groupPermissions.groupId} = ${groupMembers.groupId}
          where ${groupMembers.userId} = ${users.id} and ${groupPermissions.permission} = 'kb.publish')
        or (not exists (select 1 from ${groupMembers} where ${groupMembers.userId} = ${users.id})
          and ${users.role} = any(${sql.param(manifest.permissions['kb.publish'])}::text[])))`));
    const [company] = await db.select({ locale: organizations.locale }).from(organizations).where(eq(organizations.id, orgId));
    const words = WORDS[company?.locale ?? 'en'];
    const known = new Set(publishers.map((user) => user.email));
    const byRecipient = new Map<string, typeof due>();
    for (const article of due) {
      const owner = [article.updatedBy, article.author].find((email) => known.has(email));
      for (const email of owner ? [owner] : known) byRecipient.set(email, [...(byRecipient.get(email) ?? []), article]);
    }
    for (const [to, list] of byRecipient) {
      const sent = await sendMail({
        to,
        subject: words.subject,
        text: `${words.text}\n\n${list.map((article) => `- ${article.title}`).join('\n')}`,
      });
      // Without mail settings the articles stay pending and are announced once there are.
      if (!sent) return;
      for (const article of list) await db.update(articles).set({ reviewNotified: true }).where(eq(articles.id, article.id));
    }
  },
};
