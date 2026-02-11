# InstaAnalist

Extensão simples para Microsoft Edge/Chromium que ajuda a identificar contas que você segue mas não seguem você de volta no Instagram.

ATENÇÃO: use responsabilidade. Verifique os Termos de Uso do Instagram antes de automatizar ações. Esta extensão só extrai nomes visíveis na interface do Instagram e não faz ações automáticas.

Instalação (modo desenvolvedor no Edge):

1. Abra o Edge e vá para `edge://extensions`.
2. Ative o modo "Developer" (ou "Modo do desenvolvedor").
3. Clique em "Load unpacked" / "Carregar sem compactação" e selecione esta pasta (`f:/InstaAnalist`).
4. Abra seu perfil no Instagram, clique em "Seguidores", role até carregar os itens e volte ao popup da extensão; clique em "Scan Seguidores".
5. Abra a lista de "Seguindo", role até carregar, e clique em "Scan Seguindo".
6. Clique em "Comparar" para ver quem não te segue de volta.

Novas funcionalidades:
- Os botões de "Scan" agora tentam rolar automaticamente a janela de seguidores/seguidos para carregar mais itens antes de extrair.
- Use "Limpar marcações" no popup para remover as marcações vermelhas aplicadas na página.

Observações de implementação:
- A extração depende de elementos visíveis na página; role até o final das listas para carregar todos os usuários.
- Substitua o ícone placeholder em `icons/icon-128.png` por uma imagem real.

Se quiser, posso implementar melhorias: paginação automática, confirmação antes de excluir, marcação visual no Instagram, etc. O que prefere a seguir?