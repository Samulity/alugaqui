# Plataforma de Empréstimo de Ferramentas

Aplicação em React e Vite para consultar ferramentas, solicitar empréstimos e acompanhar devoluções. O React Router controla a navegação, o TanStack Query gerencia os dados remotos e o Supabase oferece autenticação, PostgreSQL e controle de acesso por RLS.

## Rodar localmente

1. Instale as dependências com `npm ci`.
2. Copie `.env.example` para `.env.local` na raiz do projeto.
3. Preencha `VITE_SUPABASE_URL` com a URL do projeto e `VITE_SUPABASE_PUBLISHABLE_KEY` com a chave publicável do Supabase. Use a chave publicável no frontend e mantenha chaves secretas e senhas fora dele.
4. Execute `npm run dev` e abra o endereço exibido no terminal. Reinicie o Vite após editar as variáveis.

Use `npm run lint` para verificar o código e `npm run build` para gerar a versão de produção em `dist`.

## Estrutura do projeto

- `src/main.jsx` é a entrada do app e `src/App.jsx` compõe a autenticação e as rotas.
- `src/pages/` reúne as telas de login, catálogo, empréstimos do usuário e painel administrativo.
- `src/components/` reúne os componentes compartilhados e as seções administrativas.
- `src/api/` reúne o cliente Supabase e os módulos de acesso a dados. `src/utils/` reúne funções e constantes compartilhadas.

## Preparar um banco novo

No SQL Editor do Supabase, execute os arquivos completos nesta ordem:

1. [supabase/schema.sql](supabase/schema.sql) cria as tabelas, os perfis, as permissões e as políticas RLS.
2. [supabase/emprestimos.sql](supabase/emprestimos.sql) instala as operações de empréstimo e as regras de disponibilidade.

3. [supabase/disponibilidade.sql](supabase/disponibilidade.sql) padroniza os estados e status e calcula a disponibilidade efetiva das ferramentas.

Se os dois primeiros scripts já estiverem aplicados, execute apenas `supabase/disponibilidade.sql`. A migração preserva o texto original dos valores desconhecidos e sinaliza os registros em **Ferramentas** e **Manutenções**. Selecione um valor válido e salve para concluir a revisão. Até lá, estados desconhecidos são tratados como **Necessita de manutenção** e status desconhecidos como **Em andamento**.

A marcação **Disponível para empréstimo** controla a permissão definida pelo administrador. A ferramenta também precisa estar sem empréstimo aprovado, sem manutenção em andamento e com estado diferente de **Necessita de manutenção**. O catálogo exibe o resultado calculado pelo banco. A migração preserva as marcações indisponíveis anteriores, inclusive para ferramentas já emprestadas cujo ajuste manual anterior não pode ser recuperado. Revise a marcação desses itens no painel.

## Contas e perfis

Crie e confirme as contas de teste em **Authentication → Users** no Supabase. O banco cria um perfil comum para cada conta.

- **Usuário comum** consulta o catálogo, solicita empréstimos e acompanha os próprios pedidos.
- **Administrador** acessa `/admin`, gerencia categorias, ferramentas e manutenções, aprova ou recusa pedidos e registra devoluções. Categorias com ferramentas e ferramentas com histórico de empréstimos ou manutenções vinculadas têm a exclusão bloqueada pelo banco.

Para promover uma segunda conta, substitua o e-mail no comando e execute-o no SQL Editor.

```sql
update public.perfis as p
set perfil = 'administrador'
from auth.users as u
where p.user_id = u.id
  and u.email = 'segunda-conta@exemplo.com';
```

Saia e entre novamente com essa conta para carregar o perfil atualizado.

## Configuração para a Vercel

Ao configurar o projeto na Vercel, defina as duas variáveis `VITE_SUPABASE_*` no ambiente do deploy. O arquivo [vercel.json](vercel.json) encaminha as rotas da aplicação para `index.html`, permitindo abrir e recarregar `/login` e `/admin` diretamente com o React Router.
