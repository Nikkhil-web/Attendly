import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

try {
  await prisma.$connect();
  console.info('Database connection verified. No seed records are created in Phase 1.');
} finally {
  await prisma.$disconnect();
}
