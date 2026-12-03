# Extensão "Portal do Núcleo - Entrar no Power BI"

De tempos em tempos o Power BI perde a sessão dentro do portal e mostra "Entre para ver este relatório".
Esta extensão percebe essa tela e clica em **Entrar** sozinha. Com a conta Microsoft já conectada no
navegador, a janela de login abre e fecha sem pedir nada, e o painel volta a carregar.

- Só age em painéis abertos dentro do Portal do Núcleo (não mexe no Power BI aberto direto).
- Se o clique não resolver (sessão expirada que pede senha), espera cada vez mais antes de tentar de novo:
  2 min, 10 min, 30 min e depois de hora em hora. Assim a Microsoft não bloqueia a conta por excesso de tentativas.
  As tentativas valem para todos os painéis e abas juntos e voltam a zero quando um painel entra.
- Não guarda senha. Se a Microsoft pedir senha ou código no celular, é preciso entrar à mão.

## Instalar (Chrome ou Edge), uma vez em cada navegador

1. Descompacte `extensao-powerbi.zip` numa pasta fixa do computador (ex.: `C:\Extensoes\powerbi`).
   Não apague a pasta depois: o navegador usa os arquivos dela.
2. Abra `chrome://extensions` (no Edge, `edge://extensions`).
3. Ligue o **Modo do desenvolvedor** (canto superior direito no Chrome; menu à esquerda no Edge).
4. Clique em **Carregar sem compactação** e escolha a pasta do passo 1.
5. Libere as janelas pop-up: abra `chrome://settings/content/popups` (no Edge,
   `edge://settings/content/popups`) e, em **Permitir**, adicione:
   - `https://portalnucleointeligenciadados.vercel.app`
   - `https://app.powerbi.com`
6. Na primeira vez, entre no Power BI à mão e marque **Manter conectado**.

Se o navegador avisar sobre "extensões em modo de desenvolvedor" ao abrir, é só fechar o aviso.

## Atualizar

Troque os arquivos da pasta pelos novos e clique no botão de recarregar da extensão em `chrome://extensions`.
