# Mundo Vinik (vinikautor.com.br/mundovinik)

App pessoal de escrita do Vinik: manuscrito, universo (fichas), enredo, diagramação, e-book e progresso.

## Como funciona
- `mundovinik/` é copiado para o site pelo `build.py`.
- `netlify/edge-functions/mundovinik-porteiro.js` pede a senha antes de abrir qualquer arquivo de `/mundovinik`. A senha é só do Mundo Vinik (não é a do Estúdio). O aparelho fica liberado por 10 anos; o botão Sair, na Biblioteca, desliga.
- Na primeira vez, o app abre na tela `nova-senha.html` para criar a senha. Ela fica guardada como resumo (sem volta) no Netlify Blobs, loja `mundovinik`, chave `acesso`.
- `netlify/functions/mundovinik-dados.mjs` guarda os livros no Netlify Blobs deste site (loja `mundovinik`) para sincronizar PC e celular. Não usa os bancos do Radar nem da Nexos.
- Cada aparelho guarda tudo também no navegador; sem internet, o app continua funcionando e sincroniza quando a conexão volta.
- Versões antigas dos capítulos (aba Versões) e ajustes de tela ficam só no aparelho.

## Revisão e furos com o Claude
`netlify/edge-functions/mundovinik-claude.js` chama a API do Claude. Para ligar:
1. Em https://console.anthropic.com, entre, ponha crédito em **Billing** e crie uma chave em **API Keys**. A API é cobrada à parte da assinatura do Claude.
2. Na Netlify, site vinikautor: **Site configuration → Environment variables → Add a variable**. Nome `ANTHROPIC_API_KEY`, valor: a chave.
3. **Deploys → Trigger deploy**.
Opcional: `CLAUDE_MODELO` troca o modelo (padrão `claude-sonnet-5-5`).

## Trocar ou recuperar a senha
- Trocar: Biblioteca → Trocar senha (pede a atual).
- Esqueceu: apague a chave `acesso` da loja `mundovinik` no Netlify Blobs (painel da Netlify → Blobs, ou peça ao Claude). O app volta a abrir na tela de criar senha. Os livros não são apagados.

## Norte, técnicas, ideias e banco de palavras
- `mundovinik/js/norte.js` e `oficio.js`: sugestões de elenco, roteiro do personagem, estruturas, viradas, gêneros, técnicas e Salve o gato. As ideias são resumidas com palavras próprias e trazem a fonte (McKee, Truby, Vogler, Snyder, Othon M. Garcia e outros).
- `mundovinik/js/ideias.js`: gerador de histórias (sorteio local ou com o Claude); ideias guardadas sincronizam entre aparelhos.
- Banco de palavras: tirado do dicionário analógico do Vinik. **Não fica neste repositório** (é público). O arquivo `banco-palavras.json.gz` é carregado pelo app (Biblioteca → Banco de palavras) e guardado no Netlify Blobs, chave `banco`, atrás da senha.

## Modo espelho (Manuscrito → Espelho)

Abre uma história de referência ao lado do capítulo, só para leitura. No celular, alterna entre "Referência" e "Meu texto".
A história pode vir do Claude (a partir de uma ideia, gênero e tamanho), de texto colado, de arquivo (.docx, .epub, .txt, .md) ou de outro livro seu do app.
As referências ficam na gaveta "referencias" e sincronizam entre aparelhos; o lugar onde você parou de ler fica guardado em cada aparelho.

## Palavras grudadas

Clique com o botão direito (no celular, toque longo) numa palavra sem espaço, como "ficavanoite" ou "aí.Isso", e o app oferece a correção. Um segundo clique direito na mesma palavra abre o menu normal do navegador.
A aba Palavras também lista as grudadas do capítulo.
A lista de palavras (dados/lista-pt.txt) vem do wordfreq, de Robyn Speer, licença CC BY-SA 4.0.

## Corretor (aba Revisão)

"Corrigir capítulo" usa o LanguageTool (api.languagetool.org, gratuito, sem chave): vírgula e pontuação em azul, gramática em amarelo, ortografia em vermelho, estilo em roxo. Limite da API pública: 20 pedidos e 75 KB por minuto. Se o navegador não alcançar a API, o pedido passa pela função netlify/edge-functions/mundovinik-corretor.js.
"Só vírgulas" usa o Claude com as regras de Bechara, Celso Cunha e Othon M. Garcia.
