# Variáveis de ambiente

Arquivos `.env` não entram no Git. Use os `.env.example` como base.

## Servidor (`apps/server/.env`)

| Variável       | Padrão        | Descrição                                                          |
| -------------- | ------------- | ------------------------------------------------------------------ |
| `DATABASE_URL` | obrigatória   | Conexão do PostgreSQL. **Segredo** em produção                     |
| `CORS_ORIGINS` | obrigatória   | Origens permitidas, separadas por vírgula, sem `*` nem barra final |
| `NODE_ENV`     | `development` | `development`, `test` ou `production`                              |
| `HOST`         | `127.0.0.1`   | Endereço de escuta                                                 |
| `PORT`         | `3333`        | Porta HTTP                                                         |
| `LOG_LEVEL`    | `info`        | `fatal` a `trace`, ou `silent`                                     |

O servidor não inicia se algum valor for inválido. A mensagem cita a variável, nunca o valor.

`CORS_ORIGINS` precisa conter `app://vortex` (app compilado) e, em desenvolvimento, `http://localhost:5173`.

## Desktop (`apps/desktop/.env`)

| Variável       | Padrão                  | Descrição                                        |
| -------------- | ----------------------- | ------------------------------------------------ |
| `VITE_API_URL` | `http://localhost:3333` | Endereço da API. Exige HTTPS fora de `localhost` |

Variáveis `VITE_*` são gravadas no app durante o build e qualquer pessoa pode lê-las. **Nunca** coloque segredos nelas.
