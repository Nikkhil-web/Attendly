import { prisma } from '../lib/prisma.js';
import { purgeExitedStudentTemplates } from '../modules/biometrics/biometrics.routes.js';

try {
  const deletedProfiles = await purgeExitedStudentTemplates();
  process.stdout.write(`Biometric retention completed; profiles processed: ${deletedProfiles}\n`);
} catch {
  process.stderr.write('Biometric retention failed. Check service health and database connectivity.\n');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
