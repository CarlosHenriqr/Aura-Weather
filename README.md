# 🌤️ Aura Weather — Backend

API REST do projeto **Aura Weather**, um dashboard de clima desenvolvido como projeto de portfólio em dupla.

Este repositório contém só o backend, na pasta `server/`.

---

## 🖥️ Frontend

Aplicação em **React + Vite**, na pasta `client/`. Cartões sobre uma foto real da cidade ou, quando não há, uma paisagem desenhada em WebGL. Nos dois casos, a luz acompanha o clima e a posição do sol. Segue as [diretrizes da Apple](https://developer.apple.com/design/human-interface-guidelines/materials): material padrão no conteúdo e Liquid Glass só nos controles flutuantes, com a biblioteca [Vaso](https://github.com/huozhi/vaso).

```bash
cd client
npm install
npm run dev      # com o backend rodando em outro terminal
```

Abra o endereço que aparece no terminal. Em desenvolvimento, o Vite encaminha `/api` para a `PORT` definida em `server/.env`.

| Comando | O que faz |
|---|---|
| `npm test` | Testes de interface, com a API simulada |
| `npm run lint` | ESLint; proíbe `localStorage` e `sessionStorage` |
| `npm run build` | Gera a versão de produção em `dist/` |

Em produção, se a API estiver em outro endereço, defina `VITE_API_URL` no build (ex: `https://api.exemplo.com`) e inclua o endereço do frontend em `CORS_ORIGIN`, no backend.

O botão de localização usa a permissão do navegador, que em produção só funciona com HTTPS. Quem já permitiu abre o app direto na própria cidade. As coordenadas são arredondadas para cerca de 1 km antes de sair do aparelho e não são gravadas no banco.

Para mostrar o botão do Google, copie `client/.env.example` para `client/.env` e preencha `VITE_GOOGLE_CLIENT_ID` (veja [Login com o Google](#login-com-o-google-opcional)).

---

## 🚀 Tecnologias

- **Node.js** + **Express 5** — servidor e rotas
- **Prisma 7** — acesso ao banco de dados
- **PostgreSQL** — banco de dados relacional
- **JWT** — Access Token de curta duração
- **Zod** — validação de dados
- **bcryptjs** — hash de senhas e de Refresh Tokens
- **Helmet** — segurança de headers HTTP
- **express-rate-limit** — proteção contra força bruta
- **google-auth-library** — validação do login com o Google
- **sanitize-html** — sanitização de inputs
- **Axios** — integração com a API OpenWeatherMap
- **node:test** + **ESLint** — testes e lint

---

## 📁 Estrutura do projeto

```
server/
├── prisma/
│   ├── migrations/            # Histórico de mudanças do banco
│   └── schema.prisma          # Models do banco de dados
├── src/
│   ├── config/
│   │   ├── env.js             # Valida as variáveis de ambiente ao iniciar
│   │   └── prisma.js          # Instância do Prisma Client
│   ├── controllers/           # Recebe requisições e devolve respostas
│   │   ├── auth.controller.js
│   │   ├── weather.controller.js
│   │   ├── cities.controller.js
│   │   └── alerts.controller.js
│   ├── middlewares/
│   │   ├── authenticate.js    # Validação do JWT
│   │   └── errorHandler.js    # Tratamento global de erros
│   ├── repositories/          # Acesso ao banco de dados
│   │   ├── user.repository.js
│   │   ├── session.repository.js
│   │   └── city.repository.js
│   ├── routes/                # Definição das URLs
│   │   ├── auth.routes.js
│   │   ├── weather.routes.js
│   │   ├── cities.routes.js
│   │   └── alerts.routes.js
│   ├── schemas/               # Validação dos dados de entrada (Zod)
│   │   ├── auth.schema.js
│   │   └── city.schema.js
│   ├── services/              # Regras de negócio
│   │   ├── auth.service.js
│   │   ├── google.service.js  # Valida a credencial do Google
│   │   ├── session.service.js # Cria, troca e encerra sessões
│   │   ├── weather.service.js
│   │   ├── cities.service.js
│   │   └── alerts.service.js
│   ├── utils/
│   │   └── errors.js          # Erros com status HTTP
│   ├── app.js                 # Rotas e middlewares do Express
│   └── server.js              # Entry point
├── tests/                     # Testes da API (Postgres embutido, sem Docker)
├── .env.example               # Modelo de variáveis de ambiente
├── eslint.config.js           # Regras do lint
├── prisma.config.js           # Configuração do Prisma CLI
└── package.json
```

---

## ⚙️ Como rodar localmente

### Pré-requisitos

- Node.js 20.19+
- PostgreSQL (local ou na nuvem, como o Supabase)
- Chave de API do [OpenWeatherMap](https://openweathermap.org/api)

### 1. Clone o repositório

```bash
git clone https://github.com/CarlosHenriqr/Aura-Weather.git
cd Aura-Weather/server
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Configure as variáveis de ambiente

```bash
cp .env.example .env
```

Preencha o arquivo `.env`:

```env
DATABASE_URL="postgresql://postgres.REF:senha@host.pooler.supabase.com:5432/postgres?uselibpqcompat=true&sslmode=require"
JWT_SECRET=""   # openssl rand -hex 32
OPENWEATHER_API_KEY="sua-chave-da-openweathermap"
OPENWEATHER_BASE_URL="https://api.openweathermap.org/data/2.5"
UNSPLASH_ACCESS_KEY=""
GOOGLE_CLIENT_ID=""
PORT=3333
NODE_ENV="development"                # "production" no deploy: cookie só por HTTPS
CORS_ORIGIN="http://localhost:5173"   # origens do frontend, separadas por vírgula
TRUST_PROXY=0                         # nº de proxies na frente da API em produção
```

`DATABASE_URL`, `JWT_SECRET` e `OPENWEATHER_API_KEY` são obrigatórias. As outras têm os valores acima como padrão.

`UNSPLASH_ACCESS_KEY` é opcional e vem de [unsplash.com/developers](https://unsplash.com/developers). Com ela, o fundo é uma foto real da cidade. Uma foto só é usada quando os dados dela confirmam o lugar; sem chave ou sem foto confirmada, aparece a paisagem desenhada. O plano inicial permite 50 chamadas por hora, e cada cidade nova gasta até 4. O resultado fica uma semana na memória do servidor.

#### Login com o Google (opcional)

1. No [Google Cloud Console](https://console.cloud.google.com), configure a tela de consentimento e crie um **OAuth Client ID** do tipo "Aplicativo da Web".
2. Em **Origens JavaScript autorizadas**, inclua `http://localhost`, `http://localhost:5173` e o endereço de produção.
3. Use o Client ID em `GOOGLE_CLIENT_ID` (`server/.env`) e em `VITE_GOOGLE_CLIENT_ID` (`client/.env`). O client secret não é usado.

A API não sobe se faltar uma variável obrigatória ou se o `JWT_SECRET` tiver menos de 32 caracteres ou for o de exemplo.

No Supabase, copie a URL em **Connect > Session pooler** (porta 5432) e acrescente `?uselibpqcompat=true&sslmode=require` para criptografar a conexão. Desative a **Data API** nas configurações do projeto: a aplicação só usa o Prisma, e as migrations não ativam RLS nas tabelas.

### 4. Crie as tabelas e gere o Prisma Client

```bash
npm run db:deploy
npm run db:generate
```

Para criar uma migration nova depois de alterar o `schema.prisma`, use `npm run db:migrate`.

### 5. Rode os testes (opcional)

Não precisam de banco nem de chave da API: usam um Postgres embutido (PGlite) e uma OpenWeather simulada.

```bash
npm test
npm run test:coverage
npm run lint
```

### 6. Inicie o servidor

```bash
npm run dev
```

O servidor sobe em `http://localhost:3333`. Para conferir:

```bash
curl http://localhost:3333/health
```

Em produção, use `npm start`.

---

## 🔌 Endpoints

✅ exige `Authorization: Bearer <accessToken>` · 🍪 usa o cookie `refreshToken` · ❌ rota pública

### 🔐 Autenticação

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/api/auth/register` | ❌ | Criar conta — body: `{ "name", "email", "password" }` (senha com 8+ caracteres) |
| POST | `/api/auth/login` | ❌ | Login — body: `{ "email", "password" }` |
| POST | `/api/auth/google` | ❌ | Entrar ou criar conta com o Google — body: `{ "credential" }` (ID token) |
| POST | `/api/auth/refresh` | 🍪 | Gerar novo Access Token e trocar o Refresh Token |
| POST | `/api/auth/logout` | 🍪 | Encerrar a sessão |
| GET | `/api/auth/me` | ✅ | Dados do usuário logado |

### ☁️ Clima

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/weather/current?city=` | ❌ | Clima atual |
| GET | `/api/weather/forecast?city=` | ❌ | Previsão 5 dias |
| GET | `/api/weather/hourly?city=` | ❌ | Próximas 24h, em blocos de 3h |
| GET | `/api/weather/details?city=` | ❌ | Detalhes (nascer do sol, pressão...) |
| GET | `/api/weather/nearby-city?lat=&lon=` | ❌ | Cidade mais próxima das coordenadas: `{ "city", "country" }` |
| GET | `/api/photos?city=` | ❌ | Foto da cidade com o crédito, ou `null` |

### ⭐ Cidades Favoritas

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/cities` | ✅ | Listar cidades salvas |
| POST | `/api/cities` | ✅ | Salvar cidade — body: `{ "cityName": "London", "country": "GB" }` |
| DELETE | `/api/cities/:id` | ✅ | Remover cidade |
| GET | `/api/cities/weather-all` | ✅ | Clima de todas as cidades salvas |

### 🔔 Alertas

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/alerts?city=` | ❌ | Alertas climáticos da cidade |

A API calcula os alertas de calor, frio, umidade e chuva a partir do clima atual e da previsão. Eles não são alertas oficiais.

### 🩺 Status

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/health` | ❌ | Verifica se a API está no ar |

### Erros

Todo erro volta como `{ "error": "mensagem" }`. Nos erros de validação (400), `details` lista cada campo inválido.

| Status | Quando |
|---|---|
| 400 | Dados ou JSON inválidos |
| 401 | Login incorreto, token ou sessão inválidos |
| 404 | Rota, cidade ou usuário não encontrado |
| 409 | E-mail já cadastrado ou cidade já salva |
| 422 | Limite de 20 cidades atingido |
| 429 | Limite de requisições atingido |
| 502 | Falha na OpenWeatherMap ou no Google |
| 503 | Login com o Google não configurado |

---

## 🔒 Segurança

- **Prisma ORM** — previne SQL Injection com prepared statements automáticos
- **Zod** — valida corpo e parâmetros de busca das requisições
- **sanitize-html** — remove tags HTML do nome no cadastro
- **Segredo JWT** — a API não sobe com segredo ausente, curto ou de exemplo
- **CORS** — só as origens de `CORS_ORIGIN` acessam a API pelo navegador
- **Cache de 10 minutos em memória** — evita gastar a cota da OpenWeather com buscas repetidas
- **Limite de 20 cidades salvas** por usuário
- **bcryptjs** — senhas armazenadas com hash + salt
- **JWT de curta duração** — Access Token expira em 15 minutos
- **Refresh Token** — segredo aleatório em cookie `HttpOnly`, guardado no banco como hash bcrypt, trocado a cada uso e válido por 7 dias
- **Detecção de reuso** — um Refresh Token já trocado, se usado de novo após 10 segundos, encerra a sessão
- **Login com o Google** — a API confere assinatura, validade, emissor e destinatário do ID token. Se já existir uma conta com o mesmo e-mail, ela é vinculada, e a senha e as sessões antigas são anuladas, porque o cadastro não confirma o e-mail
- **Helmet** — headers HTTP de segurança
- **Rate Limit** — 100 requisições por minuto por IP nas rotas `/api` e máximo de 10 tentativas de login (senha ou Google) e registro a cada 15 minutos por IP

---

## 🔑 Fluxo de autenticação

```
1. POST /api/auth/login
   → corpo: { user, accessToken }
   → cookie HttpOnly: refreshToken (o JavaScript não consegue ler)

2. Usar accessToken no header das rotas protegidas:
   Authorization: Bearer <accessToken>

3. Quando o accessToken expirar (15min) ou a página recarregar:
   POST /api/auth/refresh (o navegador envia o cookie sozinho)
   → retorna { accessToken } novo e troca o cookie

4. POST /api/auth/logout
   → apaga a sessão no banco e o cookie
```

### Regras para o frontend

- Guarde o `accessToken` **só em memória** (variável ou estado). Nunca em `localStorage` ou `sessionStorage`.
- Use `credentials: "include"` nas chamadas a `/api/auth/*`.
- Frontend e API precisam estar no mesmo site (ex: `app.exemplo.com` e `api.exemplo.com`), porque o cookie é `SameSite=Strict`.

---

## 🗃️ Banco de dados

| Tabela | Conteúdo | Regras |
|---|---|---|
| `users` | Nome, e-mail, hash da senha e ID do Google | E-mail e ID do Google únicos; a senha é nula em contas do Google |
| `sessions` | Hash do Refresh Token, validade e última troca | Uma por login ou cadastro |
| `saved_cities` | Cidade e país | Cada usuário salva um nome de cidade só uma vez |

Apagar um usuário apaga também as sessões e as cidades dele. O modelo completo está em [`schema.prisma`](server/prisma/schema.prisma).

---

## 👥 Autores

| Nome | GitHub |
|---|---|
| Carlos | [@CarlosHenriqr](https://github.com/CarlosHenriqr) |


---

## 📄 Licença

[MIT](LICENSE)
