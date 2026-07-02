import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

// Crée (ou met à jour) UNIQUEMENT le compte super-admin de la plateforme.
// Idempotent : aucune suppression, peut être relancé sans risque (réinitialise
// le mot de passe au passage si besoin). Sûr à exécuter sur la prod.
//
// Identifiants lus depuis les variables d'environnement :
//   SUPERADMIN_EMAIL    (défaut : superadmin@plateforme.local)
//   SUPERADMIN_PASSWORD (défaut : superadmin123)

const prisma = new PrismaClient();

const DEFAULT_SUPERADMIN_PASSWORD = 'superadmin123';

async function main() {
  const email = (process.env.SUPERADMIN_EMAIL ?? 'superadmin@plateforme.local').toLowerCase().trim();
  const password = process.env.SUPERADMIN_PASSWORD ?? DEFAULT_SUPERADMIN_PASSWORD;
  // En production, refuser le mot de passe par défaut : un compte plateforme à mot de passe
  // public serait une porte ouverte. Définir SUPERADMIN_PASSWORD dans l'environnement.
  if (process.env.NODE_ENV === 'production' && password === DEFAULT_SUPERADMIN_PASSWORD) {
    throw new Error(
      'SUPERADMIN_PASSWORD doit être défini en production (le mot de passe par défaut est refusé).'
    );
  }
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, isSuperAdmin: true, isActive: true },
    create: { email, passwordHash, displayName: 'Super Admin', isSuperAdmin: true },
  });

  console.log('✅ Super-admin prêt :');
  console.log('   email        :', user.email);
  console.log('   isSuperAdmin :', user.isSuperAdmin);
  console.log('   mot de passe : (valeur de SUPERADMIN_PASSWORD, défaut « superadmin123 »)');
}

main()
  .catch((e) => {
    console.error('❌ Échec création super-admin :', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
