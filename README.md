# DevSentinel 🛰️ - Professional Developer Utility Suite

DevSentinel is a high-performance, dark-themed local developer dashboard and helper utility suite. Originally designed as an S3 diagnostics tool, it has been expanded into a comprehensive toolbox for web developers, cloud engineers, and software architects.

---

## 🛠️ Integrated Developer Utilities

### 1. 🪣 AWS S3 Explorer & Diagnostics
* **Diagnostics Suite**: Runs a 5-step automated connection/permission audit (Connect, List, Upload, Download, Delete) with interactive logging.
* **Audit Dashboard**: Live audits Versioning, Public Access Block, bucket policy status, encryption types, and lifecycle counts.
* **File Explorer**: Drag-and-drop file uploader (up to 50MB) with upload progress indicators, presigned download URLs, and double-confirm deletions.

### 2. 🌐 S3 CORS Configurator
* Read and modify CORS rules on the active bucket.
* Apply presets for development (Allow All `*`) or restrictive testing (Allow Localhosts) with one click.

### 3. 🛡️ AWS IAM Policy Generator
* Select desired action permissions (Read, List, Write, Delete, Audit) and compile secure, copy-pasteable IAM Policy JSONs for target buckets.

### 4. 💻 AWS SDK Code Builder
* Select an AWS S3 operation type (Initialize client, List, Upload, Download link, Delete).
* Instantly generate ready-to-run source code snippets for:
  * **Node.js (AWS SDK v3)**
  * **Python (Boto3)**
  * **Go (AWS SDK v2)**
  * **cURL command line**

### 5. 📝 JSON Formatter & Validator
* Real-time validation of JSON string structures.
* Auto-formats (pretty-print) with custom indentation or minifies payload strings instantly.

### 6. 🔑 JWT Debugger & Token Decoder
* Paste a JWT to decode it into distinct color-coded panels (Header, Payload Claims).
* Automatically checks expiration (`exp`) claims and shows expiration statuses in real-time.

### 7. 📥 Base64 Text & File Converter
* **Text Mode**: Encode plain text to Base64 or decode Base64 strings.
* **File Mode**: Drag-and-drop local files to instantly compile base64 Data URLs for frontend code embeds.

### 8. 🔍 Interactive Regex Tester
* Test regular expressions and flags (`g`, `i`, `m`) against test payloads.
* Highlight matches in real-time and list matching counts.

---

## Getting Started

### 📋 Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### 🚀 Running the App

1. **Open your terminal** in the project directory:
   ```powershell
   cd "c:\Users\Karan Purkait\Desktop\S3 bucket checker"
   ```

2. **Install the dependencies**:
   ```bash
   npm install
   ```

3. **Start the local server**:
   ```bash
   npm start
   ```

4. **Open your browser** and navigate to:
   ```
   http://localhost:3001
   ```

---

## Technologies Used
- **Backend**: Node.js, Express, Multer, AWS SDK for JavaScript v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- **Frontend**: Vanilla CSS3 (Custom Variables, Flexbox, Grid, CSS Transitions), Semantic HTML5, Vanilla JavaScript (ES6 Modules, Fetch API, XMLHttpRequests)
- **Icons**: Hand-crafted inline SVG icons for fast, offline load speeds.
