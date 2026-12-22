# 🌤️ Aura Weather — Backend

API REST do projeto **Aura Weather**, um dashboard de clima desenvolvido como projeto de portfólio em dupla.

---

## 🚀 Tecnologias

- **Node.js** + **Express** — servidor e rotas
- **Prisma ORM** — acesso ao banco de dados
- **PostgreSQL** — banco de dados relacional
- **JWT** — autenticação com Access Token + Refresh Token
- **Zod** — validação de dados
- **bcryptjs** — hash de senhas
- **Helmet** — segurança de headers HTTP
- **express-rate-limit** — proteção contra força bruta
- **sanitize-html** — sanitização de inputs
- **Axios** — integração com a API OpenWeatherMap

---

## 📁 Estrutura do projeto

```
server/
├── prisma/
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
│   │   ├── weather.service.js
│   │   ├── cities.service.js
│   │   └── alerts.service.js
│   ├── utils/
│   │   └── errors.js          # Erros com status HTTP
│   ├── app.js                 # Rotas e middlewares do Express
│   └── server.js              # Entry point
├── test/                      # Testes da API
├── .env.example               # Modelo de variáveis de ambiente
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
git clone https://github.com/seu-usuario/aura-weather.git
cd aura-weather/server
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
PORT=3333
NODE_ENV="development"                # "production" no deploy: cookie só por HTTPS
CORS_ORIGIN="http://localhost:5173"   # origens do frontend, separadas por vírgula
TRUST_PROXY=0                         # nº de proxies na frente da API em produção
```

A API não sobe se faltar alguma variável obrigatória ou se o `JWT_SECRET` for curto ou de exemplo.

No Supabase, copie a URL em **Connect > Session pooler** (porta 5432) e acrescente `?uselibpqcompat=true&sslmode=require` para criptografar a conexão. Desative a **Data API** nas configurações do projeto: a aplicação só usa o Prisma, e as migrations não ativam RLS nas tabelas.

### 4. Crie as tabelas e gere o Prisma Client

```bash
npm run db:deploy
npm run db:generate
```

Para criar uma migration nova depois de alterar o `schema.prisma`, use `npm run db:migrate`.

### 5. Rode os testes (opcional)

Não precisam de banco nem de chave da API.

```bash
npm test
npm run lint
```

### 6. Inicie o servidor

```bash
npm run dev
```

O servidor sobe em `http://localhost:3333`.

---

## 🔌 Endpoints

### 🔐 Autenticação

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/api/auth/register` | ❌ | Criar conta |
| POST | `/api/auth/login` | ❌ | Login |
| POST | `/api/auth/refresh` | 🍪 | Gerar novo Access Token e trocar o Refresh Token |
| POST | `/api/auth/logout` | 🍪 | Encerrar a sessão |
| GET | `/api/auth/me` | ✅ | Dados do usuário logado |

### ☁️ Clima

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/weather/current?city=` | ❌ | Clima atual |
| GET | `/api/weather/forecast?city=` | ❌ | Previsão 5 dias |
| GET | `/api/weather/hourly?city=` | ❌ | Dados por hora |
| GET | `/api/weather/details?city=` | ❌ | Detalhes (nascer do sol, pressão...) |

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

---

## 🔒 Segurança

- **Prisma ORM** — previne SQL Injection com prepared statements automáticos
- **Zod** — valida e tipifica todos os dados de entrada
- **sanitize-html** — remove tags HTML do nome no cadastro
- **Segredo JWT** — a API não sobe com segredo ausente, curto ou de exemplo
- **CORS** — só as origens de `CORS_ORIGIN` acessam a API pelo navegador
- **Cache de 10 minutos** — evita gastar a cota da OpenWeather com buscas repetidas
- **Limite de 20 cidades salvas** por usuário
- **bcryptjs** — senhas armazenadas com hash + salt
- **JWT de curta duração** — Access Token expira em 15 minutos
- **Refresh Token** — segredo aleatório em cookie `HttpOnly`, guardado no banco como hash bcrypt, trocado a cada uso e válido por 7 dias
- **Helmet** — headers HTTP de segurança
- **Rate Limit** — 100 requisições por minuto por IP em toda a API e máximo de 10 tentativas de login/registro a cada 15 minutos por IP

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

```prisma
model User {
  id          String      @id @default(uuid())
  name        String
  email       String      @unique
  password    String
  savedCities SavedCity[]
  sessions    Session[]
}

model Session {
  id        String   @id @default(uuid())
  tokenHash String   // bcrypt do refresh token
  expiresAt DateTime
  rotatedAt DateTime
  user      User     @relation(...)
}

model SavedCity {
  id       String @id @default(uuid())
  cityName String
  country  String
  user     User   @relation(...)
}
```

---

## 👥 Autores

| Nome | GitHub |
|---|---|
| Carlo | [@carlo](https://github.com/CarlosHenriqr) |


---

## 📄 Licença

MIT
