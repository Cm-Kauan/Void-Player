# Testar com dois computadores

Para dois PCs com Windows na mesma rede, antes de existir um servidor hospedado (Fase 5). O **PC 1** roda o servidor e o **PC 2** só o app.

> A mídia por um endereço de rede foi testada em uma única máquina. O roteiro completo, com dois PCs, ainda precisa ser confirmado.

O app só aceita servidores sem criptografia em `localhost`. Por isso, o PC 2 encaminha o próprio `localhost` para o PC 1, e essa regra de segurança continua valendo.

## PC 1

1. Descubra o IP com `ipconfig` (por exemplo, `192.168.0.10`).
2. Crie `infra/.env`:

   ```ini
   LIVEKIT_BIND=0.0.0.0
   LIVEKIT_NODE_IP=192.168.0.10
   ```

3. Em `apps/server/.env`, use `HOST=0.0.0.0`.
4. Em um PowerShell de administrador, libere as portas só para a rede local:

   ```powershell
   New-NetFirewallRule -DisplayName "Vortex TCP" -Direction Inbound -Protocol TCP -LocalPort 3333,7880,7881 -RemoteAddress LocalSubnet -Action Allow
   ```

   ```powershell
   New-NetFirewallRule -DisplayName "Vortex UDP" -Direction Inbound -Protocol UDP -LocalPort 7882 -RemoteAddress LocalSubnet -Action Allow
   ```

5. Execute `pnpm infra:up` e `pnpm dev`.

## PC 2

1. Em um PowerShell de administrador, troque o IP e execute:

   ```powershell
   netsh interface portproxy add v4tov4 listenaddress=127.0.0.1 listenport=3333 connectaddress=192.168.0.10 connectport=3333
   ```

   ```powershell
   netsh interface portproxy add v4tov4 listenaddress=127.0.0.1 listenport=7880 connectaddress=192.168.0.10 connectport=7880
   ```

2. Com o projeto clonado, execute `pnpm install`, `pnpm build` e `pnpm --filter @vortex/desktop exec electron .`.

## O que conferir

- Imagem e som do jogo no outro PC, com o jogo em tela cheia cobrindo o Vortex.
- Se quem fala **ouve a própria voz de volta** com "Enviar o som do PC" ligado.
- A faixa vermelha de quem transmite: resolução, FPS e se aparece "placa de vídeo" ou "processador".

## Desfazer

No PC 2:

```powershell
netsh interface portproxy delete v4tov4 listenaddress=127.0.0.1 listenport=3333
```

```powershell
netsh interface portproxy delete v4tov4 listenaddress=127.0.0.1 listenport=7880
```

No PC 1, apague `infra/.env`, volte `HOST=127.0.0.1` e remova as regras:

```powershell
Remove-NetFirewallRule -DisplayName "Vortex TCP","Vortex UDP"
```
