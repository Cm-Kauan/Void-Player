# 0001: Monorepo e versões

**Estado:** aceita

App e servidor vivem em um monorepo pnpm para compartilhar contratos e mudar juntos. Não usamos Turborepo: com quatro pacotes, os scripts do pnpm bastam.

As versões são exatas. Duas ficam atrás da mais recente:

- **TypeScript 6.0.3**, pois `typescript-eslint` 8.77 exige versão menor que 6.1.
- **Prisma 7.10.1**, pois a versão estável de `@prisma/client` ainda é a 7, embora a CLI já tenha a 8.
