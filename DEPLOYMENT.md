# Free Deployment Guide 🚀

This guide explains how to deploy the DevSentinel Developer Suite online completely **free of charge** using **Render** and **GitHub**.

---

## 📌 Free Deployment Platforms

Since this project has a Node.js Express backend and static assets, it requires a host that supports running active web servers. 

The best free option is **[Render.com](https://render.com/)**:
* **Cost**: $0/month (Free Tier).
* **Setup**: Connects directly to GitHub and auto-deploys on every code push.
* **Limitations**: If the application receives no traffic for 15 minutes, the server goes to "sleep". When someone visits the URL again, it takes about 50 seconds to "wake up".

---

## 🛠️ Step-by-Step Deployment on Render

### Step 1: Create a GitHub Repository
1. Log in to [GitHub](https://github.com/).
2. Create a new repository (can be **Private** or **Public**). Do not initialize it with a README.
3. In your local terminal, initialize Git, commit the files, and push them to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit of DevSentinel"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   ```
   *Note: Your `.gitignore` is already configured to prevent your local `config.json` and `.env` (containing your real AWS Secret keys) from being pushed to GitHub. This keeps your credentials secure.*

---

### Step 2: Sign Up on Render
1. Go to **[Render.com](https://render.com/)** and click **Sign Up**.
2. Connect your **GitHub** account during signup.

---

### Step 3: Create a Web Service
1. Click the **New +** button in the Render dashboard and select **Web Service**.
2. Under "Connect a repository", search for your DevSentinel repository and click **Connect**.
3. Configure the following deployment settings:
   * **Name**: `devsentinel-suite` (or any name you prefer)
   * **Region**: Choose a region closest to your location.
   * **Branch**: `main`
   * **Runtime**: `Node`
   * **Build Command**: `npm install`
   * **Start Command**: `npm start`
   * **Instance Type**: Select **Free** ($0/mo).

---

### Step 4: Configure Environment Variables (Crucial for Free Tier)
Because Render's free tier has **ephemeral storage**, files generated at runtime (like `config.json`) will be wiped out whenever the server restarts or goes to sleep.
To keep your bucket configuration permanent:

1. In the creation screen, scroll down and click **Advanced**.
2. Click **Add Environment Variable** and define your S3 credentials:

| Key | Value | Description |
| :--- | :--- | :--- |
| `S3_ACCESS_KEY_ID` | `AKIAIOSFODNN7EXAMPLE` | Your AWS Access Key |
| `S3_SECRET_ACCESS_KEY` | `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLE` | Your AWS Secret Key |
| `S3_BUCKET_NAME` | `my-awesome-s3-bucket` | Name of your S3 Bucket |
| `S3_REGION` | `us-east-1` | S3 Bucket Region |
| `S3_SESSION_TOKEN` | *(Optional)* | For temporary session keys |
| `S3_ENDPOINT` | *(Optional)* | For MinIO, Cloudflare R2, etc. |
| `S3_FORCE_PATH_STYLE` | `true` or `false` | Set `true` for MinIO endpoints |

3. Click **Create Web Service**.

---

### Step 5: Verify Deployment
Render will build and deploy the app. After 2–3 minutes, you will receive a unique URL (e.g., `https://devsentinel-suite.onrender.com`).
* Open the URL.
* If you set the Environment Variables, DevSentinel will immediately display **"Configured"** and load your bucket explorer!
* If you did not set Environment Variables, you can still save credentials directly in the UI, but note they will reset when the server restarts.

