# Deployment without Docker on the PC

The repository is configured to build the Cloudflare Container on GitHub's hosted Ubuntu runner. Docker Desktop is not required locally.

Add these repository secrets in GitHub (`Settings → Secrets and variables → Actions`):

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID` (`11fa01f10dc45b3be461796e2437296e`)

Push to `main` or run **Deploy Anytool** manually. The workflow runs tests, builds the Pages assets, builds the FFmpeg/LibreOffice/ImageMagick container on GitHub's runner, and deploys the Worker.

The API token needs permission to deploy Workers and manage the configured R2 bucket, Queue, Workers AI binding, Durable Object, and Container application.
