# CLIPMESTRE AI

SaaS para edição de vídeos, SEO, thumbnails e publicação no YouTube.

O Render Blueprint em `render.yaml` cria API Node/FFmpeg e frontend Vite. Configure `OPENAI_API_KEY`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no serviço `clipmestre-api` e cadastre o redirect URI `https://clipmestre-api.onrender.com/api/youtube/callback` no Google Cloud.

Atenção: no plano gratuito, SQLite e uploads ficam em disco efêmero e podem ser perdidos em reinicializações/redeploys. Para produção, use PostgreSQL e armazenamento persistente.
