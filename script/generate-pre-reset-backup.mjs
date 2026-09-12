import fs from 'node:fs';
import path from 'node:path';

const BACKUP_DIR = path.resolve('backups');

const leaderboardData = [
  { rank: 1, user_id: 22, name: "Tanvir Rahman Taiyeb", email: "tanvirtaiyeb@gmail.com", xp: 1335, lessons_completed: 12, quiz_points: 185, quizzes_taken: 17, exercises_passed: 0, perfect_quizzes: 10, answered: 37 },
  { rank: 2, user_id: 5, name: "Snigdho", email: "snigdho185@gmail.com", xp: 1095, lessons_completed: 12, quiz_points: 150, quizzes_taken: 14, exercises_passed: 0, perfect_quizzes: 9, answered: 30 },
  { rank: 3, user_id: 9, name: "Ehsan Ahmed", email: "ehsanahmedshksc2011@gmail.com", xp: 884, lessons_completed: 10, quiz_points: 115, quizzes_taken: 11, exercises_passed: 0, perfect_quizzes: 7, answered: 23 },
  { rank: 4, user_id: 60, name: "Afif Ul Islam", email: "iafiful868@gmail.com", xp: 655, lessons_completed: 11, quiz_points: 88, quizzes_taken: 9, exercises_passed: 0, perfect_quizzes: 5, answered: 18 },
  { rank: 5, user_id: 13, name: "Araf Hossain Ayan", email: "ayanarafhossain9@gmail.com", xp: 451, lessons_completed: 12, quiz_points: 50, quizzes_taken: 5, exercises_passed: 0, perfect_quizzes: 3, answered: 10 },
  { rank: 6, user_id: 23, name: "Akib Daiyan", email: "kheladaakter88@gmail.com", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 7, user_id: 21, name: "FrustratedFI", email: "faidthegamer67@gmail.com", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 8, user_id: 32, name: "Kakashi", email: "unlinked-32@accounts.invalid", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 9, user_id: 10, name: "Rafia Reza", email: "therealrafia@gmail.com", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 10, user_id: 45, name: "RAyhan", email: "unlinked-45@accounts.invalid", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 11, user_id: 24, name: "Sayeed", email: "unlinked-24@accounts.invalid", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 12, user_id: 20, name: "SYNTAX", email: "siddiqzubayar@gmail.com", xp: 290, lessons_completed: 29, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 13, user_id: 50, name: "Aquib Bhuiyan", email: "bhuiyanaquib@gmail.com", xp: 140, lessons_completed: 14, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 14, user_id: 37, name: "Tajbid Mustakim", email: "unlinked-37@accounts.invalid", xp: 130, lessons_completed: 13, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 15, user_id: 8, name: "Saleh Ahmed Samir", email: "salehahmedsamir734@gmail.com", xp: 120, lessons_completed: 12, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 16, user_id: 34, name: "IGN:variable", email: "unlinked-34@accounts.invalid", xp: 100, lessons_completed: 10, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 17, user_id: 43, name: "Jabir", email: "unlinked-43@accounts.invalid", xp: 100, lessons_completed: 10, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 18, user_id: 36, name: "Nawshin", email: "unlinked-36@accounts.invalid", xp: 100, lessons_completed: 10, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 19, user_id: 14, name: "Rafayat", email: "unlinked-14@accounts.invalid", xp: 95, lessons_completed: 9, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 20, user_id: 35, name: "Noor", email: "unlinked-35@accounts.invalid", xp: 90, lessons_completed: 9, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 21, user_id: 33, name: "Farhan", email: "unlinked-33@accounts.invalid", xp: 80, lessons_completed: 8, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 22, user_id: 6, name: "Afreeda Aroush Muskan", email: "afreedaarush@gmail.com", xp: 60, lessons_completed: 6, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 23, user_id: 31, name: "Mushfiq", email: "unlinked-31@accounts.invalid", xp: 60, lessons_completed: 6, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 24, user_id: 59, name: "Talha", email: "unlinked-59@accounts.invalid", xp: 60, lessons_completed: 6, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 25, user_id: 28, name: "Maha", email: "unlinked-28@accounts.invalid", xp: 50, lessons_completed: 5, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 26, user_id: 58, name: "Wᴀʜᴀʙ W", email: "unlinked-58@accounts.invalid", xp: 30, lessons_completed: 3, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 27, user_id: 65, name: "SASHFEE mahatab", email: "unlinked-65@accounts.invalid", xp: 25, lessons_completed: 0, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 28, user_id: 38, name: "NUSRAT JAHAN", email: "unlinked-38@accounts.invalid", xp: 20, lessons_completed: 2, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 29, user_id: 39, name: "Aqsa", email: "unlinked-39@accounts.invalid", xp: 10, lessons_completed: 1, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 30, user_id: 29, name: "Ruponti", email: "unlinked-29@accounts.invalid", xp: 10, lessons_completed: 1, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 },
  { rank: 31, user_id: 52, name: "Sohan", email: "unlinked-52@accounts.invalid", xp: 1, lessons_completed: 0, quiz_points: 0, quizzes_taken: 0, exercises_passed: 0, perfect_quizzes: 0, answered: 0 }
];

const adminData = {
  user_id: 2,
  name: "Mahadi Hasan",
  email: "mhasancy@gmail.com",
  role: "admin",
  xp: 66,
  lessons_completed: 4,
  quiz_points: 0,
  quizzes_taken: 0,
  exercises_passed: 0
};

// 1. Write Markdown Report
let md = `# Production Leaderboard Pre-Reset Backup\n\n`;
md += `**Database:** \`mahadi-labs\` (Cloudflare D1)\n`;
md += `**Backup Date:** ${new Date().toISOString()}\n`;
md += `**Total Ranked Learners:** ${leaderboardData.length}\n\n`;
md += `This document contains the complete snapshot of all users and their leaderboard standings immediately prior to the zero-reset on the production database.\n\n`;
md += `| Rank | User ID | Name | Email | Total XP | Lessons Completed | Quiz Points | Quizzes Taken | Accuracy |\n`;
md += `| :---: | :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: |\n`;

for (const row of leaderboardData) {
  const acc = row.answered > 0 ? `${Math.round((row.quiz_points / row.answered) * 100)}%` : '—';
  md += `| ${row.rank} | ${row.user_id} | **${row.name}** | \`${row.email}\` | **${row.xp}** | ${row.lessons_completed} | ${row.quiz_points} | ${row.quizzes_taken} | ${acc} |\n`;
}

md += `\n### Administrator Record (Excluded from Public Leaderboard by Policy)\n\n`;
md += `- **User ID:** ${adminData.user_id}\n`;
md += `- **Name:** ${adminData.name}\n`;
md += `- **Email:** ${adminData.email}\n`;
md += `- **XP:** ${adminData.xp}\n`;
md += `- **Lessons Completed:** ${adminData.lessons_completed}\n`;

fs.writeFileSync(path.join(BACKUP_DIR, 'LEADERBOARD_STANDINGS_PRE_RESET.md'), md, 'utf8');

// 2. Write JSON Backup
const jsonPayload = {
  database: 'mahadi-labs',
  backupTimestamp: new Date().toISOString(),
  description: 'Complete pre-reset production leaderboard records and individual learner standings',
  totalRankedLearners: leaderboardData.length,
  standings: leaderboardData,
  adminRecord: adminData
};

fs.writeFileSync(path.join(BACKUP_DIR, 'production_leaderboard_backup_pre_reset.json'), JSON.stringify(jsonPayload, null, 2), 'utf8');

// 3. Write SQL Restore File
let sql = `-- =====================================================================
-- Cloudflare D1 Production Leaderboard Restore Script
-- Database: mahadi-labs
-- Backup Date: ${new Date().toISOString()}
-- =====================================================================

-- 1. Restore User Learning Stats
`;

for (const row of leaderboardData) {
  sql += `UPDATE user_learning_stats SET xp = ${row.xp}, lessons_completed = ${row.lessons_completed}, exercises_passed = ${row.exercises_passed}, quiz_points = ${row.quiz_points}, quizzes_taken = ${row.quizzes_taken}, answered = ${row.answered}, perfect_quizzes = ${row.perfect_quizzes} WHERE user_id = ${row.user_id};\n`;
}

sql += `\n-- Admin user restore\n`;
sql += `UPDATE user_learning_stats SET xp = ${adminData.xp}, lessons_completed = ${adminData.lessons_completed} WHERE user_id = ${adminData.user_id};\n`;

sql += `\n-- 2. Restore Leaderboard Cache\n`;
const now = Date.now();
for (const row of leaderboardData) {
  sql += `INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (${row.rank}, ${row.user_id}, ${row.xp}, ${now});\n`;
}

fs.writeFileSync(path.join(BACKUP_DIR, 'production_leaderboard_restore_pre_reset.sql'), sql, 'utf8');

console.log('Pre-reset backup artifacts successfully generated in backups/');
