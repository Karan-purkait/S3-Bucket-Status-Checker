require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { 
  S3Client, 
  ListObjectsV2Command, 
  PutObjectCommand, 
  GetObjectCommand, 
  DeleteObjectCommand, 
  GetBucketLocationCommand,
  GetBucketVersioningCommand,
  GetPublicAccessBlockCommand,
  GetBucketEncryptionCommand,
  GetBucketCorsCommand,
  PutBucketCorsCommand,
  GetBucketPolicyStatusCommand,
  GetBucketWebsiteCommand,
  GetBucketLifecycleConfigurationCommand
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Configure Multer for in-memory file uploads
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

const CONFIG_PATH = path.join(__dirname, 'config.json');

// Local S3 Client instance
let s3Client = null;
let currentConfig = null;

// Load config from file or environment variables
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf8');
      currentConfig = JSON.parse(data);
      initS3Client(currentConfig);
      console.log('Successfully loaded S3 configuration from config.json');
      return;
    }
  } catch (err) {
    console.error('Failed to load S3 configuration from file:', err.message);
  }

  // Fallback to Environment Variables (useful for cloud deployments like Render)
  const envConfig = {
    accessKeyId: process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.S3_SESSION_TOKEN || process.env.AWS_SESSION_TOKEN || '',
    region: process.env.S3_REGION || process.env.AWS_REGION || 'us-east-1',
    bucketName: process.env.S3_BUCKET_NAME || process.env.AWS_BUCKET_NAME,
    endpoint: process.env.S3_ENDPOINT || '',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true'
  };

  if (envConfig.accessKeyId && envConfig.secretAccessKey && envConfig.bucketName) {
    currentConfig = envConfig;
    initS3Client(currentConfig);
    console.log('Successfully loaded S3 configuration from environment variables');
  }
}

// Initialize AWS S3 Client
function initS3Client(config) {
  if (!config || !config.accessKeyId || !config.secretAccessKey || !config.bucketName) {
    s3Client = null;
    return false;
  }

  const s3Config = {
    credentials: {
      accessKeyId: config.accessKeyId.trim(),
      secretAccessKey: config.secretAccessKey.trim(),
    },
    region: config.region ? config.region.trim() : 'us-east-1',
  };

  // Add session token if provided
  if (config.sessionToken && config.sessionToken.trim()) {
    s3Config.credentials.sessionToken = config.sessionToken.trim();
  }

  // Add custom endpoint if provided
  if (config.endpoint && config.endpoint.trim()) {
    s3Config.endpoint = config.endpoint.trim();
  }

  // Force path style routing if requested
  if (config.forcePathStyle) {
    s3Config.forcePathStyle = true;
  }

  s3Client = new S3Client(s3Config);
  return true;
}

// Helper to check if S3 Client is initialized
function checkS3Client(res) {
  if (!s3Client || !currentConfig) {
    res.status(400).json({ 
      success: false, 
      message: 'S3 configuration is missing or invalid. Please save your S3 settings first.' 
    });
    return false;
  }
  return true;
}

// Load config on startup
loadConfig();

// API Endpoints

// 1. Get Configuration (masked secret key for security in logs, but returnable for UI config)
app.get('/api/config', (req, res) => {
  if (!currentConfig) {
    return res.json({ success: true, configured: false, config: null });
  }
  
  // Return configuration (keep secret key masked in transit if preferred, but for editing we send it back)
  res.json({ 
    success: true, 
    configured: true, 
    config: {
      accessKeyId: currentConfig.accessKeyId,
      secretAccessKey: currentConfig.secretAccessKey,
      sessionToken: currentConfig.sessionToken || '',
      region: currentConfig.region || 'us-east-1',
      bucketName: currentConfig.bucketName,
      endpoint: currentConfig.endpoint || '',
      forcePathStyle: !!currentConfig.forcePathStyle
    } 
  });
});

// 2. Save Configuration
app.post('/api/config', (req, res) => {
  const { accessKeyId, secretAccessKey, sessionToken, region, bucketName, endpoint, forcePathStyle } = req.body;
  
  if (!accessKeyId || !secretAccessKey || !bucketName) {
    return res.status(400).json({ 
      success: false, 
      message: 'Access Key ID, Secret Access Key, and Bucket Name are required.' 
    });
  }

  const newConfig = {
    accessKeyId: accessKeyId.trim(),
    secretAccessKey: secretAccessKey.trim(),
    sessionToken: sessionToken ? sessionToken.trim() : '',
    region: region ? region.trim() : 'us-east-1',
    bucketName: bucketName.trim(),
    endpoint: endpoint ? endpoint.trim() : '',
    forcePathStyle: !!forcePathStyle
  };

  try {
    const initialized = initS3Client(newConfig);
    if (!initialized) {
      throw new Error('S3 Client initialization failed.');
    }

    currentConfig = newConfig;
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(newConfig, null, 2), 'utf8');
    
    res.json({ 
      success: true, 
      message: 'Configuration saved and S3 client initialized successfully!' 
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      message: `Failed to initialize S3 Client: ${err.message}` 
    });
  }
});

// 3. Clear Configuration
app.delete('/api/config', (req, res) => {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      fs.unlinkSync(CONFIG_PATH);
    }
    s3Client = null;
    currentConfig = null;
    res.json({ success: true, message: 'Configuration cleared successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: `Failed to clear configuration: ${err.message}` });
  }
});

// 4. Run S3 Diagnostics Suite
app.get('/api/diagnostics', async (req, res) => {
  if (!checkS3Client(res)) return;

  const bucketName = currentConfig.bucketName;
  const diagnosticResults = {
    bucketName,
    region: currentConfig.region,
    timestamp: new Date().toISOString(),
    tests: {
      connection: { status: 'pending', message: '', details: null },
      listObjects: { status: 'pending', message: '', details: null },
      uploadObject: { status: 'pending', message: '', details: null },
      downloadObject: { status: 'pending', message: '', details: null },
      deleteObject: { status: 'pending', message: '', details: null }
    },
    fullyFunctional: false
  };

  const testFileKey = `s3-checker-test-temp-${Date.now()}.txt`;
  const testFileContent = `AWS S3 Checker Diagnostic File\nTimestamp: ${new Date().toISOString()}\nThis file was automatically uploaded to verify S3 write permission, and should be deleted automatically.`;

  // Test 1: Connection & Bucket existence (GetBucketLocation or head/list placeholder)
  try {
    diagnosticResults.tests.connection.status = 'running';
    // We try to fetch the location. Note: GetBucketLocation can sometimes return empty string for us-east-1
    const command = new GetBucketLocationCommand({ Bucket: bucketName });
    const response = await s3Client.send(command);
    
    diagnosticResults.tests.connection.status = 'success';
    diagnosticResults.tests.connection.message = `Successfully connected to bucket. Region response: ${response.LocationConstraint || 'us-east-1 (default)'}`;
    diagnosticResults.tests.connection.details = response;
  } catch (err) {
    diagnosticResults.tests.connection.status = 'error';
    diagnosticResults.tests.connection.message = `Connection failed: ${err.message}`;
    diagnosticResults.tests.connection.details = {
      code: err.name,
      message: err.message,
      requestId: err.$metadata?.requestId,
      statusCode: err.$metadata?.httpStatusCode
    };
    
    // If the connection test fails, we can't reliably run others, but we will try list anyway.
  }

  // Test 2: List Objects
  try {
    diagnosticResults.tests.listObjects.status = 'running';
    const command = new ListObjectsV2Command({ Bucket: bucketName, MaxKeys: 5 });
    const response = await s3Client.send(command);
    
    diagnosticResults.tests.listObjects.status = 'success';
    diagnosticResults.tests.listObjects.message = `Successfully listed objects. Found ${response.KeyCount} objects (max 5 listed in test).`;
    diagnosticResults.tests.listObjects.details = {
      keyCount: response.KeyCount,
      isTruncated: response.IsTruncated,
      prefix: response.Prefix
    };
  } catch (err) {
    diagnosticResults.tests.listObjects.status = 'error';
    diagnosticResults.tests.listObjects.message = `List objects failed: ${err.message}`;
    diagnosticResults.tests.listObjects.details = {
      code: err.name,
      message: err.message,
      statusCode: err.$metadata?.httpStatusCode
    };
  }

  // Test 3: Upload Object
  try {
    diagnosticResults.tests.uploadObject.status = 'running';
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: testFileKey,
      Body: testFileContent,
      ContentType: 'text/plain'
    });
    const response = await s3Client.send(command);
    
    diagnosticResults.tests.uploadObject.status = 'success';
    diagnosticResults.tests.uploadObject.message = `Successfully uploaded test file '${testFileKey}'.`;
    diagnosticResults.tests.uploadObject.details = response;
  } catch (err) {
    diagnosticResults.tests.uploadObject.status = 'error';
    diagnosticResults.tests.uploadObject.message = `Upload failed: ${err.message}`;
    diagnosticResults.tests.uploadObject.details = {
      code: err.name,
      message: err.message,
      statusCode: err.$metadata?.httpStatusCode
    };
  }

  // Test 4: Download Object (only if upload succeeded)
  if (diagnosticResults.tests.uploadObject.status === 'success') {
    try {
      diagnosticResults.tests.downloadObject.status = 'running';
      const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: testFileKey
      });
      const response = await s3Client.send(command);
      const dataStr = await response.Body.transformToString();
      
      if (dataStr === testFileContent) {
        diagnosticResults.tests.downloadObject.status = 'success';
        diagnosticResults.tests.downloadObject.message = `Successfully downloaded test file and verified content integrity.`;
      } else {
        diagnosticResults.tests.downloadObject.status = 'warning';
        diagnosticResults.tests.downloadObject.message = `Downloaded test file but content did not match!`;
      }
      diagnosticResults.tests.downloadObject.details = {
        contentType: response.ContentType,
        contentLength: response.ContentLength,
        contentReceivedLength: dataStr.length
      };
    } catch (err) {
      diagnosticResults.tests.downloadObject.status = 'error';
      diagnosticResults.tests.downloadObject.message = `Download failed: ${err.message}`;
      diagnosticResults.tests.downloadObject.details = {
        code: err.name,
        message: err.message,
        statusCode: err.$metadata?.httpStatusCode
      };
    }
  } else {
    diagnosticResults.tests.downloadObject.status = 'skipped';
    diagnosticResults.tests.downloadObject.message = `Skipped download test because upload test failed.`;
  }

  // Test 5: Delete Object (only if upload succeeded)
  if (diagnosticResults.tests.uploadObject.status === 'success') {
    try {
      diagnosticResults.tests.deleteObject.status = 'running';
      const command = new DeleteObjectCommand({
        Bucket: bucketName,
        Key: testFileKey
      });
      const response = await s3Client.send(command);
      
      diagnosticResults.tests.deleteObject.status = 'success';
      diagnosticResults.tests.deleteObject.message = `Successfully deleted temporary diagnostic file from bucket.`;
      diagnosticResults.tests.deleteObject.details = response;
    } catch (err) {
      diagnosticResults.tests.deleteObject.status = 'error';
      diagnosticResults.tests.deleteObject.message = `Delete failed: ${err.message}`;
      diagnosticResults.tests.deleteObject.details = {
        code: err.name,
        message: err.message,
        statusCode: err.$metadata?.httpStatusCode
      };
    }
  } else {
    diagnosticResults.tests.deleteObject.status = 'skipped';
    diagnosticResults.tests.deleteObject.message = `Skipped delete test because upload test failed.`;
  }

  // Set aggregated status
  const statuses = Object.values(diagnosticResults.tests).map(t => t.status);
  const hasErrors = statuses.includes('error');
  const hasPending = statuses.includes('pending') || statuses.includes('running');
  
  if (!hasErrors && !hasPending) {
    diagnosticResults.fullyFunctional = true;
  }

  res.json({ success: true, results: diagnosticResults });
});

// 5. Browse / List Objects
app.get('/api/files', async (req, res) => {
  if (!checkS3Client(res)) return;

  const prefix = req.query.prefix || '';
  const bucketName = currentConfig.bucketName;

  try {
    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
    });
    const response = await s3Client.send(command);
    
    // Map items
    const files = (response.Contents || []).map(item => ({
      key: item.Key,
      lastModified: item.LastModified,
      size: item.Size,
      eTag: item.ETag,
      storageClass: item.StorageClass
    }));

    // Filter folders (directories usually end in / or we can list common prefixes if doing folder nav)
    // For a simple bucket explorer, displaying them flat but with search/sort is super useful
    res.json({ 
      success: true, 
      files: files,
      prefix: response.Prefix,
      isTruncated: response.IsTruncated
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      message: `Failed to list files: ${err.message}` 
    });
  }
});

// 6. Upload File
app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!checkS3Client(res)) return;

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded.' });
  }

  const bucketName = currentConfig.bucketName;
  const fileKey = req.body.key || req.file.originalname;

  try {
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
      Body: req.file.buffer,
      ContentType: req.file.mimetype
    });
    
    await s3Client.send(command);
    res.json({ 
      success: true, 
      message: `Successfully uploaded file '${fileKey}' to S3!`,
      file: {
        key: fileKey,
        size: req.file.size,
        contentType: req.file.mimetype
      }
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      message: `Failed to upload file: ${err.message}` 
    });
  }
});

// 7. Download File (Generate Presigned URL)
app.get('/api/download', async (req, res) => {
  if (!checkS3Client(res)) return;

  const key = req.query.key;
  if (!key) {
    return res.status(400).json({ success: false, message: 'File key is required.' });
  }

  const bucketName = currentConfig.bucketName;

  try {
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: key
    });
    
    // Generate pre-signed URL valid for 1 hour (3600 seconds)
    const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
    
    res.json({ 
      success: true, 
      url: url,
      message: 'Presigned download URL generated successfully' 
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      message: `Failed to generate download URL: ${err.message}` 
    });
  }
});

// 8. Delete File
app.delete('/api/files', async (req, res) => {
  if (!checkS3Client(res)) return;

  const key = req.query.key;
  if (!key) {
    return res.status(400).json({ success: false, message: 'File key is required.' });
  }

  const bucketName = currentConfig.bucketName;

  try {
    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key
    });
    
    await s3Client.send(command);
    res.json({ 
      success: true, 
      message: `Successfully deleted file '${key}' from S3!` 
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      message: `Failed to delete file: ${err.message}` 
    });
  }
});

// 9. Get detailed S3 bucket status and properties
app.get('/api/bucket-status', async (req, res) => {
  if (!checkS3Client(res)) return;

  const bucketName = currentConfig.bucketName;
  const statusReport = {
    bucketName,
    region: currentConfig.region,
    checkedAt: new Date().toISOString(),
    properties: {}
  };

  // Versioning status
  try {
    const response = await s3Client.send(new GetBucketVersioningCommand({ Bucket: bucketName }));
    statusReport.properties.versioning = response.Status || 'Suspended/Disabled';
  } catch (err) {
    statusReport.properties.versioning = err.name === 'AccessDenied' ? 'Access Denied (s3:GetBucketVersioning)' : `Unavailable: ${err.message}`;
  }

  // Public Access Block
  try {
    const response = await s3Client.send(new GetPublicAccessBlockCommand({ Bucket: bucketName }));
    statusReport.properties.publicAccessBlock = {
      blockPublicAcls: response.PublicAccessBlockConfiguration.BlockPublicAcls,
      ignorePublicAcls: response.PublicAccessBlockConfiguration.IgnorePublicAcls,
      blockPublicPolicy: response.PublicAccessBlockConfiguration.BlockPublicPolicy,
      restrictPublicBuckets: response.PublicAccessBlockConfiguration.RestrictPublicBuckets
    };
  } catch (err) {
    statusReport.properties.publicAccessBlock = err.name === 'NoSuchPublicAccessBlockConfiguration' 
      ? 'Not Configured (Public Access allowed by default)' 
      : err.name === 'AccessDenied' 
        ? 'Access Denied (s3:GetPublicAccessBlock)' 
        : `Unavailable: ${err.message}`;
  }

  // Encryption status
  try {
    const response = await s3Client.send(new GetBucketEncryptionCommand({ Bucket: bucketName }));
    const rules = response.ServerSideEncryptionConfiguration?.Rules || [];
    statusReport.properties.encryption = rules.map(r => r.ApplyServerSideEncryptionByDefault?.SSEAlgorithm).join(', ') || 'None';
  } catch (err) {
    statusReport.properties.encryption = err.name === 'ServerSideEncryptionConfigurationNotFoundError'
      ? 'None'
      : err.name === 'AccessDenied'
        ? 'Access Denied (s3:GetEncryptionConfiguration)'
        : `Unavailable: ${err.message}`;
  }

  // CORS status
  try {
    const response = await s3Client.send(new GetBucketCorsCommand({ Bucket: bucketName }));
    statusReport.properties.cors = (response.CORSRules || []).map(r => `${r.AllowedOrigins.join(', ')} (${r.AllowedMethods.join(', ')})`).join('; ') || 'Configured';
  } catch (err) {
    statusReport.properties.cors = err.name === 'NoSuchCORSConfiguration'
      ? 'Not Configured'
      : err.name === 'AccessDenied'
        ? 'Access Denied (s3:GetBucketCORS)'
        : `Unavailable: ${err.message}`;
  }

  // Policy Status (Checks if public)
  try {
    const response = await s3Client.send(new GetBucketPolicyStatusCommand({ Bucket: bucketName }));
    statusReport.properties.policyStatus = response.PolicyStatus?.IsPublic ? 'Public' : 'Private';
  } catch (err) {
    statusReport.properties.policyStatus = err.name === 'AccessDenied' 
      ? 'Access Denied (s3:GetBucketPolicyStatus)' 
      : 'None (Default Private)';
  }

  // Static Website Hosting
  try {
    const response = await s3Client.send(new GetBucketWebsiteCommand({ Bucket: bucketName }));
    statusReport.properties.website = {
      indexDocument: response.IndexDocument?.Suffix,
      errorDocument: response.ErrorDocument?.Key
    };
  } catch (err) {
    statusReport.properties.website = err.name === 'NoSuchWebsiteConfiguration'
      ? 'Disabled'
      : err.name === 'AccessDenied'
        ? 'Access Denied (s3:GetBucketWebsite)'
        : `Unavailable: ${err.message}`;
  }

  // Lifecycle Rules count
  try {
    const response = await s3Client.send(new GetBucketLifecycleConfigurationCommand({ Bucket: bucketName }));
    statusReport.properties.lifecycle = `${(response.Rules || []).length} Rule(s) Configured`;
  } catch (err) {
    statusReport.properties.lifecycle = err.name === 'NoSuchLifecycleConfiguration'
      ? 'None'
      : err.name === 'AccessDenied'
        ? 'Access Denied (s3:GetLifecycleConfiguration)'
        : `Unavailable: ${err.message}`;
  }

  res.json({ success: true, status: statusReport });
});

// 10. Get S3 CORS Configuration
app.get('/api/cors', async (req, res) => {
  if (!checkS3Client(res)) return;
  const bucketName = currentConfig.bucketName;
  try {
    const response = await s3Client.send(new GetBucketCorsCommand({ Bucket: bucketName }));
    res.json({ success: true, corsRules: response.CORSRules || [] });
  } catch (err) {
    if (err.name === 'NoSuchCORSConfiguration') {
      res.json({ success: true, corsRules: [] });
    } else {
      res.status(500).json({ success: false, message: err.message, name: err.name });
    }
  }
});

// 11. Update S3 CORS Configuration
app.post('/api/cors', async (req, res) => {
  if (!checkS3Client(res)) return;
  const bucketName = currentConfig.bucketName;
  const { corsRules } = req.body;
  
  if (!Array.isArray(corsRules)) {
    return res.status(400).json({ success: false, message: 'Invalid CORS rules format. Must be an array.' });
  }

  try {
    await s3Client.send(new PutBucketCorsCommand({
      Bucket: bucketName,
      CORSConfiguration: { CORSRules: corsRules }
    }));
    res.json({ success: true, message: 'CORS Configuration updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Global Error Handler (catches Multer limits and general runtime errors)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ success: false, message: 'File is too large. Maximum size allowed is 50MB.' });
    }
    return res.status(400).json({ success: false, message: `Upload error: ${err.message}` });
  }
  
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ success: false, message: err.message || 'An unexpected server error occurred.' });
});

// Default path redirects to dashboard frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`S3 Bucket Checker backend is running at http://localhost:${PORT}`);
});
