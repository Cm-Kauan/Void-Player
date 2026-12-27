# Variáveis de ambiente

Arquivos `.env` não entram no Git. Use os `.env.example` como base.

## Servidor (`apps/server/.env`)

| Variável             | Padrão        | Descrição                                                                                                     |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | obrigatória   | Conexão do PostgreSQL. **Segredo** em produção                                                                |
| `CORS_ORIGINS`       | obrigatória   | Origens permitidas, separadas por vírgula, sem `*` nem barra final                                            |
| `JWT_SECRET`         | obrigatória   | Assina os tokens de acesso, com 32 caracteres ou mais. **Segredo**. O valor de exemplo é recusado em produção |
| `LIVEKIT_URL`        | obrigatória   | Endereço do LiveKit. Exige `wss://` fora de `localhost`                                                       |
| `LIVEKIT_API_KEY`    | obrigatória   | Identifica o servidor no LiveKit                                                                              |
| `LIVEKIT_API_SECRET` | obrigatória   | Assina os tokens de mídia, com 32 caracteres ou mais. **Segredo**. O valor de exemplo é recusado em produção  |
| `NODE_ENV`           | `development` | `development`, `test` ou `production`                                                                         |
| `HOST`               | `127.0.0.1`   | Endereço de escuta                                                                                            |
| `PORT`               | `3333`        | Porta HTTP                                                                                                    |
| `TRUSTED_PROXIES`    | vazio         | IPs ou faixas dos proxies reversos, separados por vírgula. Só deles a API aceita o IP real de quem chama      |
| `LOG_LEVEL`          | `info`        | `fatal` a `trace`, ou `silent`                                                                                |

O servidor não inicia se algum valor for inválido. A mensagem cita a variável, nunca o valor.

`CORS_ORIGINS` precisa conter `app://vortex` (app compilado) e, em desenvolvimento, `http://localhost:5173`.

Para gerar um `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Trocar esse valor derruba só os tokens de acesso, que o app renova sozinho.

## Desktop (`apps/desktop/.env`)

| Variável           | Padrão                  | Descrição                                               |
| ------------------ | ----------------------- | ------------------------------------------------------- |
| `VITE_API_URL`     | `http://localhost:3333` | Endereço da API. Exige HTTPS fora de `localhost`        |
| `VITE_LIVEKIT_URL` | `ws://localhost:7880`   | Endereço do LiveKit. Exige `wss://` fora de `localhost` |

Variáveis `VITE_*` são gravadas no app durante o build e qualquer pessoa pode lê-las. **Nunca** coloque segredos nelas.
