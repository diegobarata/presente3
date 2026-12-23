# Presente — Voucher de Limpeza de Pele

One-page interativa em Next.js pensada para abertura via QR Code no celular.

## Fluxo da experiência

1. **Tela inicial**: botão **Resgatar presente**.
2. **Limpeza do rosto**: exibe a primeira foto com o texto sobreposto **"Limpe o rosto"**. Ao passar o dedo de um lado para o outro, surge espuma/gotículas e, ao concluir, uma animação de enxágue revela a segunda foto.
3. **Comemoração**: exibe a segunda foto com a mensagem sobreposta **"Parabéns! Você ganhou um voucher de limpeza de pele"** acompanhada de fogos de artifício subindo a partir da parte inferior da tela.
4. **Revelação final**: ao tocar novamente, a mensagem sobreposta some, a foto permanece limpa e abaixo dela aparece **"Olhe no fundo da caixa"**.

## Rodar localmente

```bash
npm install
npm run dev
```

## Deploy na Vercel

1. Conecte o repositório `diegobarata/presente3` na [Vercel](https://vercel.com/new).
2. Mantenha as configurações padrão de **Next.js** e clique em **Deploy**.
3. Gere o QR Code apontando para a URL publicada pela Vercel.
