# Atualização Microlins Currículos — login obrigatório e modelo visual com foto

## Instalação
1. No repositório `microlinscacoal2022/Microlins-Curriculos`, substitua **somente** os arquivos `index.html` e `app.js` pelos dois desta atualização.
2. **Não** substitua `config.js`, pois ele já contém as credenciais públicas corretas do seu Supabase.
3. O Render republica a partir do GitHub. Recarregue o navegador com Ctrl+F5.
4. Teste com usuário existente: login, criação, foto, salvar, Meus currículos, visualizar, editar, PDF.

## Compatibilidade
Usa a mesma tabela `public.curriculos` e os mesmos campos (`nome`, `conteudo`, `usuario_id`). Currículos antigos permanecem disponíveis. Os novos campos e fotos são guardados dentro de `conteudo` (JSONB), sem alterar o SQL. Foto é reduzida no navegador antes do envio. PDFs são gerados pela opção Imprimir > Salvar como PDF.

## Segurança antes do lançamento
A confirmação de e-mail foi desativada temporariamente nos testes. Reative **Confirm email** em Supabase Authentication > Sign In / Providers e configure um SMTP com domínio de envio verificado antes de abrir cadastro ao público. Adicione aviso de privacidade e política de retenção apropriados antes de coletar dados de alunos, especialmente menores de idade. Não envie chave secreta ao GitHub.

## Modelo
O currículo replica a organização visual do exemplo enviado (faixa azul, foto circular, duas colunas, títulos azuis e seções). Não reutiliza a foto nem os dados da pessoa da imagem de referência.

## Atualização Microlins Conecta — fluxo e acesso de alunos

1. Execute `INSTALAR_ACESSO_ALUNOS.sql` no SQL Editor do Supabase. O script pressupõe que `INSTALAR_ADMIN_SUPABASE.sql` já foi executado para criar `is_curriculos_admin()`.
2. Cadastre os e-mails dos alunos em `public.alunos_autorizados` (somente e-mails cadastrados e ativos conseguem abrir o gerador). Exemplo de INSERT está comentado no script.
3. Publique os arquivos atualizados no repositório/serviço de hospedagem.
4. Fluxo após login: galeria de modelos → “Criar um novo currículo” → preenchimento dos dados → visualização → salvar/PDF.

O teste DISC continua disponível como recurso opcional; ele não bloqueia mais a criação do currículo. O cadastro de conta no Supabase não concede acesso por si só: o e-mail também precisa estar autorizado pela escola.
