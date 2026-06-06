// S3 Sentinel Client Controller
document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements - Sidebar / Config
    const settingsForm = document.getElementById('settings-form');
    const awsAccessKey = document.getElementById('aws-access-key');
    const awsSecretKey = document.getElementById('aws-secret-key');
    const awsSessionToken = document.getElementById('aws-session-token');
    const awsRegion = document.getElementById('aws-region');
    const awsBucketName = document.getElementById('aws-bucket-name');
    const awsEndpoint = document.getElementById('aws-endpoint');
    const awsPathStyle = document.getElementById('aws-path-style');
    const toggleAdvanced = document.getElementById('toggle-advanced');
    const advancedSettings = document.getElementById('advanced-settings');
    const toggleSecret = document.getElementById('toggle-secret');
    const configStatus = document.getElementById('config-status');
    const saveSettingsBtn = document.getElementById('save-settings-btn');
    const clearSettingsBtn = document.getElementById('clear-settings-btn');
    const activeBucketDisplay = document.getElementById('active-bucket-display');

    // DOM Elements - Diagnostics
    const runDiagnosticsBtn = document.getElementById('run-diagnostics-btn');
    const diagSpinner = document.getElementById('diag-spinner');
    const diagnosticOutcome = document.getElementById('diagnostic-outcome');
    const outcomeIconContainer = document.getElementById('outcome-icon-container');
    const outcomeTitle = document.getElementById('outcome-title');
    const outcomeDesc = document.getElementById('outcome-desc');
    const diagSteps = document.querySelectorAll('.diag-step');

    // DOM Elements - Explorer
    const refreshExplorerBtn = document.getElementById('refresh-explorer-btn');
    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const fileSearch = document.getElementById('file-search');
    const bucketStats = document.getElementById('bucket-stats');
    const fileListBody = document.getElementById('file-list-body');
    const uploadProgressContainer = document.getElementById('upload-progress-container');
    const uploadFilename = document.getElementById('upload-filename');
    const uploadPercentage = document.getElementById('upload-percentage');
    const uploadProgressBar = document.getElementById('upload-progress-bar');

    // DOM Elements - Modal
    const confirmModal = document.getElementById('confirm-modal');
    const deleteFileName = document.getElementById('delete-file-name');
    const deleteCancelBtn = document.getElementById('delete-cancel-btn');
    const deleteConfirmBtn = document.getElementById('delete-confirm-btn');

    // DOM Elements - Status Audit
    const refreshStatusBtn = document.getElementById('refresh-status-btn');
    const auditVersioning = document.getElementById('audit-versioning');
    const auditPublicAccess = document.getElementById('audit-public-access');
    const auditPolicyStatus = document.getElementById('audit-policy-status');
    const auditEncryption = document.getElementById('audit-encryption');
    const auditCors = document.getElementById('audit-cors');
    const auditWebsite = document.getElementById('audit-website');
    const auditLifecycle = document.getElementById('audit-lifecycle');

    // State Variables
    let isConfigured = false;
    let allFiles = [];
    let fileToDelete = null;

    // --- Core Startup ---
    checkConfiguration();

    // --- Event Listeners: Config Panel ---
    toggleAdvanced.addEventListener('click', () => {
        const isHidden = advancedSettings.classList.contains('hidden');
        if (isHidden) {
            advancedSettings.classList.remove('hidden');
            toggleAdvanced.textContent = 'Hide';
        } else {
            advancedSettings.classList.add('hidden');
            toggleAdvanced.textContent = 'Show';
        }
    });

    toggleSecret.addEventListener('click', () => {
        const type = awsSecretKey.getAttribute('type') === 'password' ? 'text' : 'password';
        awsSecretKey.setAttribute('type', type);
        
        // Toggle eye icon
        if (type === 'text') {
            toggleSecret.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
        } else {
            toggleSecret.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
        }
    });

    settingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const payload = {
            accessKeyId: awsAccessKey.value,
            secretAccessKey: awsSecretKey.value,
            sessionToken: awsSessionToken.value,
            region: awsRegion.value,
            bucketName: awsBucketName.value,
            endpoint: awsEndpoint.value,
            forcePathStyle: awsPathStyle.checked
        };

        saveSettingsBtn.disabled = true;
        saveSettingsBtn.textContent = 'Initializing...';

        try {
            const res = await fetch('/api/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                configModal.classList.add('hidden'); // Close modal
                await checkConfiguration();
                
                // Auto-run diagnostics on successful save to prove it works
                runDiagnosticsSuite();
            } else {
                showToast(data.message || 'Failed to save configuration', 'error');
            }
        } catch (err) {
            showToast(`Server connection error: ${err.message}`, 'error');
        } finally {
            saveSettingsBtn.disabled = false;
            saveSettingsBtn.textContent = 'Save Settings';
        }
    });

    clearSettingsBtn.addEventListener('click', async () => {
        if (!confirm('Are you sure you want to clear the saved configuration?')) return;
        
        try {
            const res = await fetch('/api/config', { method: 'DELETE' });
            const data = await res.json();
            
            if (data.success) {
                showToast(data.message, 'success');
                configModal.classList.add('hidden'); // Close modal
                settingsForm.reset();
                advancedSettings.classList.add('hidden');
                toggleAdvanced.textContent = 'Show';
                await checkConfiguration();
            } else {
                showToast(data.message || 'Failed to clear settings', 'error');
            }
        } catch (err) {
            showToast(`Server connection error: ${err.message}`, 'error');
        }
    });

    // --- Diagnostics Trigger ---
    runDiagnosticsBtn.addEventListener('click', () => {
        runDiagnosticsSuite();
    });

    // --- Status Audit Trigger ---
    refreshStatusBtn.addEventListener('click', () => {
        runBucketStatusAudit();
    });

    // --- File Explorer Events ---
    refreshExplorerBtn.addEventListener('click', () => {
        fetchFiles();
    });

    fileSearch.addEventListener('input', (e) => {
        filterAndRenderFiles(e.target.value);
    });

    // --- Drag and Drop File Handlers ---
    ['dragenter', 'dragover'].forEach(eventName => {
        uploadZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            if (!isConfigured) return;
            uploadZone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        uploadZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            uploadZone.classList.remove('dragover');
        }, false);
    });

    uploadZone.addEventListener('drop', (e) => {
        if (!isConfigured) return;
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length) {
            handleFileUpload(files[0]);
        }
    });

    uploadZone.addEventListener('click', (e) => {
        if (e.target !== fileInput && !uploadZone.classList.contains('disabled')) {
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (fileInput.files.length) {
            handleFileUpload(fileInput.files[0]);
        }
    });

    // --- Delete Confirmation Modal Actions ---
    deleteCancelBtn.addEventListener('click', () => {
        confirmModal.classList.add('hidden');
        fileToDelete = null;
    });

    deleteConfirmBtn.addEventListener('click', async () => {
        if (!fileToDelete) return;
        
        deleteConfirmBtn.disabled = true;
        deleteConfirmBtn.textContent = 'Deleting...';

        try {
            const res = await fetch(`/api/files?key=${encodeURIComponent(fileToDelete)}`, {
                method: 'DELETE'
            });
            const data = await res.json();

            if (data.success) {
                showToast(data.message, 'success');
                fetchFiles(); // Refresh explorer
            } else {
                showToast(data.message || 'Failed to delete file', 'error');
            }
        } catch (err) {
            showToast(`Network error: ${err.message}`, 'error');
        } finally {
            confirmModal.classList.add('hidden');
            deleteConfirmBtn.disabled = false;
            deleteConfirmBtn.textContent = 'Delete Object';
            fileToDelete = null;
        }
    });

    // --- Core Functions ---

    // 1. Check Configuration Status
    async function checkConfiguration() {
        try {
            const res = await fetch('/api/config');
            const data = await res.json();

            if (data.success && data.configured) {
                isConfigured = true;
                configStatus.textContent = 'Configured';
                configStatus.className = 'status-badge badge-green';
                clearSettingsBtn.classList.remove('hidden');

                // Populate Form Fields
                awsAccessKey.value = data.config.accessKeyId || '';
                awsSecretKey.value = data.config.secretAccessKey || '';
                awsSessionToken.value = data.config.sessionToken || '';
                awsRegion.value = data.config.region || 'us-east-1';
                awsBucketName.value = data.config.bucketName || '';
                awsEndpoint.value = data.config.endpoint || '';
                awsPathStyle.checked = !!data.config.forcePathStyle;

                if (data.config.endpoint) {
                    advancedSettings.classList.remove('hidden');
                    toggleAdvanced.textContent = 'Hide';
                }

                // Enable Diagnostics & Explorer controls
                runDiagnosticsBtn.disabled = false;
                refreshStatusBtn.disabled = false;
                refreshExplorerBtn.disabled = false;
                fileSearch.disabled = false;
                uploadZone.classList.remove('disabled');
                fileInput.disabled = false;

                activeBucketDisplay.textContent = `s3://${data.config.bucketName} (${data.config.region})`;
                activeBucketDisplay.style.color = 'var(--color-primary)';
                
                // Fetch current files and run status checks
                fetchFiles();
                runBucketStatusAudit();
            } else {
                isConfigured = false;
                configStatus.textContent = 'Unconfigured';
                configStatus.className = 'status-badge badge-red';
                clearSettingsBtn.classList.add('hidden');
                
                // Disable controls
                runDiagnosticsBtn.disabled = true;
                refreshStatusBtn.disabled = true;
                refreshExplorerBtn.disabled = true;
                fileSearch.disabled = true;
                uploadZone.classList.add('disabled');
                fileInput.disabled = true;

                activeBucketDisplay.textContent = 'No active S3 connection loaded.';
                activeBucketDisplay.style.color = 'var(--color-text-muted)';
                
                // Reset file list to empty state
                renderEmptyTable("No AWS S3 configurations loaded. Save settings to explore files.");
                resetDiagnosticStepsUI();
                resetBucketStatusAuditUI();
            }
        } catch (err) {
            showToast(`Failed to load server configurations: ${err.message}`, 'error');
        }
    }

    // 2. Fetch Files
    async function fetchFiles() {
        if (!isConfigured) return;

        refreshExplorerBtn.disabled = true;
        refreshExplorerBtn.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" class="spin-icon"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            Loading...
        `;

        try {
            const res = await fetch('/api/files');
            const data = await res.json();

            if (data.success) {
                allFiles = data.files || [];
                filterAndRenderFiles(fileSearch.value);
            } else {
                showToast(data.message || 'Failed to fetch files', 'error');
                renderEmptyTable(`Failed to fetch S3 objects: ${data.message}`);
            }
        } catch (err) {
            showToast(`Failed to list files: ${err.message}`, 'error');
            renderEmptyTable(`Network error listing objects: ${err.message}`);
        } finally {
            refreshExplorerBtn.disabled = false;
            refreshExplorerBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
                Refresh
            `;
        }
    }

    // 3. Filter & Render File Table
    function filterAndRenderFiles(searchTerm = '') {
        const term = searchTerm.toLowerCase().trim();
        const filtered = allFiles.filter(file => file.key.toLowerCase().includes(term));

        // Update stats
        const totalSize = filtered.reduce((acc, f) => acc + (f.size || 0), 0);
        bucketStats.textContent = `${filtered.length} Object(s) (${formatBytes(totalSize)})`;

        if (filtered.length === 0) {
            if (term) {
                renderEmptyTable(`No objects match search term "${searchTerm}"`);
            } else {
                renderEmptyTable("This S3 bucket is empty. Drag & drop a file to upload!");
            }
            return;
        }

        fileListBody.innerHTML = '';
        filtered.forEach(file => {
            const tr = document.createElement('tr');
            
            const lastModDate = file.lastModified ? new Date(file.lastModified).toLocaleString() : 'N/A';
            const sizeFormatted = formatBytes(file.size);
            const storageClass = file.storageClass || 'STANDARD';

            tr.innerHTML = `
                <td class="file-key-col">${escapeHTML(file.key)}</td>
                <td>${lastModDate}</td>
                <td>${sizeFormatted}</td>
                <td><span class="step-badge" style="background: rgba(255,255,255,0.05); color: var(--color-text-main)">${storageClass}</span></td>
                <td class="actions-col">
                    <div class="action-buttons-wrapper">
                        <button class="action-btn btn-dl" data-key="${escapeHTML(file.key)}" title="Download File">
                            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        </button>
                        <button class="action-btn btn-del" data-key="${escapeHTML(file.key)}" title="Delete File">
                            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
                    </div>
                </td>
            `;

            // Bind Actions
            tr.querySelector('.btn-dl').addEventListener('click', () => downloadFile(file.key));
            tr.querySelector('.btn-del').addEventListener('click', () => triggerDeleteModal(file.key));

            fileListBody.appendChild(tr);
        });
    }

    // 4. File Upload (Track progress with XMLHttpRequest)
    function handleFileUpload(file) {
        if (!isConfigured) return;

        // Show Progress Container
        uploadProgressContainer.classList.remove('hidden');
        uploadFilename.textContent = file.name;
        uploadPercentage.textContent = '0%';
        uploadProgressBar.style.width = '0%';

        const formData = new FormData();
        formData.append('file', file);
        formData.append('key', file.name);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload', true);

        // Upload progress listener
        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentComplete = Math.round((e.loaded / e.total) * 100);
                uploadPercentage.textContent = `${percentComplete}%`;
                uploadProgressBar.style.width = `${percentComplete}%`;
            }
        });

        // Response listener
        xhr.addEventListener('load', () => {
            let response = {};
            try {
                response = JSON.parse(xhr.responseText);
            } catch (err) {
                response = { success: false, message: 'Invalid response format from server.' };
            }

            if (xhr.status === 200 && response.success) {
                showToast(response.message, 'success');
                fetchFiles(); // Reload file browser
            } else {
                showToast(response.message || 'File upload failed.', 'error');
            }

            // Clean up progress bar after a short delay
            setTimeout(() => {
                uploadProgressContainer.classList.add('hidden');
                fileInput.value = ''; // Reset input file
            }, 2000);
        });

        xhr.addEventListener('error', () => {
            showToast('Network error during file upload.', 'error');
            uploadProgressContainer.classList.add('hidden');
            fileInput.value = '';
        });

        xhr.send(formData);
    }

    // 5. Download File (Get Presigned URL and Trigger download)
    async function downloadFile(key) {
        try {
            const res = await fetch(`/api/download?key=${encodeURIComponent(key)}`);
            const data = await res.json();

            if (data.success && data.url) {
                showToast('Presigned download link generated. Commencing download...', 'info');
                
                // Create temporary anchor tag to download file
                const a = document.createElement('a');
                a.href = data.url;
                // S3 presigned URL might not enforce content-disposition download name, 
                // but setting target="_blank" is a reliable fallback
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            } else {
                showToast(data.message || 'Failed to download file', 'error');
            }
        } catch (err) {
            showToast(`Failed to trigger download: ${err.message}`, 'error');
        }
    }

    // 6. Delete File Confirmation Trigger
    function triggerDeleteModal(key) {
        fileToDelete = key;
        deleteFileName.textContent = key;
        confirmModal.classList.remove('hidden');
    }

    // 7. Run S3 Diagnostics Suite with staggered step-by-step animations
    async function runDiagnosticsSuite() {
        if (!isConfigured) return;

        // Reset UI status & logs
        resetDiagnosticStepsUI();
        diagnosticOutcome.classList.add('hidden');
        
        runDiagnosticsBtn.disabled = true;
        diagSpinner.classList.remove('hidden');
        
        try {
            const res = await fetch('/api/diagnostics');
            const data = await res.json();

            if (!data.success) {
                showToast(data.message || 'Diagnostics execution failed.', 'error');
                return;
            }

            const results = data.results;
            const stepsOrder = ['connection', 'listObjects', 'uploadObject', 'downloadObject', 'deleteObject'];
            
            // Stagger step reveals for premium diagnostic animation feel
            for (let i = 0; i < stepsOrder.length; i++) {
                const stepKey = stepsOrder[i];
                const stepResult = results.tests[stepKey];
                const stepEl = document.querySelector(`.diag-step[data-step="${stepKey}"]`);
                
                if (!stepEl) continue;

                // Mark current running
                updateStepUI(stepEl, 'running', 'Running', 'Running test checks...');
                await delay(700); // 700ms visual delay per step

                // Apply actual results
                updateStepUI(stepEl, stepResult.status, capitalize(stepResult.status), stepResult.message, stepResult.details);
            }

            // Display outcome banner
            renderOutcomeBanner(results);
            
            // Refresh file list and S3 status
            fetchFiles();
            runBucketStatusAudit();

        } catch (err) {
            showToast(`Diagnostics connection failed: ${err.message}`, 'error');
        } finally {
            runDiagnosticsBtn.disabled = false;
            diagSpinner.classList.add('hidden');
        }
    }

    // 8. S3 Configuration & Security Audit
    async function runBucketStatusAudit() {
        if (!isConfigured) return;

        refreshStatusBtn.disabled = true;
        refreshStatusBtn.innerHTML = `
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" class="spin-icon"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            Auditing...
        `;

        const elements = [
            auditVersioning, auditPublicAccess, auditPolicyStatus, 
            auditEncryption, auditCors, auditWebsite, auditLifecycle
        ];

        // Set checking state
        elements.forEach(el => {
            el.className = 'audit-value value-loading';
            el.textContent = 'Checking...';
        });

        try {
            const res = await fetch('/api/bucket-status');
            const data = await res.json();

            if (!data.success) {
                showToast(data.message || 'Audit execution failed.', 'error');
                return;
            }

            const properties = data.status.properties;

            // 1. Versioning
            setAuditValueUI(auditVersioning, properties.versioning, getVersioningClass(properties.versioning));

            // 2. Public Access Block
            const pabText = formatPublicAccessBlock(properties.publicAccessBlock);
            setAuditValueUI(auditPublicAccess, pabText, getPublicAccessBlockClass(pabText));

            // 3. Policy Status
            setAuditValueUI(auditPolicyStatus, properties.policyStatus, getPolicyStatusClass(properties.policyStatus));

            // 4. Encryption
            setAuditValueUI(auditEncryption, properties.encryption, getEncryptionClass(properties.encryption));

            // 5. CORS
            setAuditValueUI(auditCors, properties.cors, getCorsClass(properties.cors));

            // 6. Website
            const websiteText = formatWebsite(properties.website);
            setAuditValueUI(auditWebsite, websiteText, getWebsiteClass(websiteText));

            // 7. Lifecycle
            setAuditValueUI(auditLifecycle, properties.lifecycle, getLifecycleClass(properties.lifecycle));

        } catch (err) {
            showToast(`Bucket status audit failed: ${err.message}`, 'error');
            elements.forEach(el => {
                el.className = 'audit-value status-error';
                el.textContent = 'Failed';
            });
        } finally {
            refreshStatusBtn.disabled = false;
            refreshStatusBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
                Run Audit
            `;
        }
    }

    function setAuditValueUI(el, text, statusClass) {
        el.className = `audit-value ${statusClass}`;
        el.textContent = text;
        el.title = text; // Show tooltip for overflow text
    }

    function resetBucketStatusAuditUI() {
        const elements = [
            auditVersioning, auditPublicAccess, auditPolicyStatus, 
            auditEncryption, auditCors, auditWebsite, auditLifecycle
        ];
        elements.forEach(el => {
            el.className = 'audit-value';
            el.textContent = '—';
            el.removeAttribute('title');
        });
    }

    // Class & text formatters
    function getVersioningClass(val) {
        if (val === 'Enabled') return 'status-enabled';
        if (val === 'Suspended' || val === 'Suspended/Disabled') return 'status-disabled';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-error';
    }

    function formatPublicAccessBlock(val) {
        if (typeof val === 'string') return val;
        if (!val) return 'Not Configured';
        
        const { blockPublicAcls, ignorePublicAcls, blockPublicPolicy, restrictPublicBuckets } = val;
        if (blockPublicAcls && ignorePublicAcls && blockPublicPolicy && restrictPublicBuckets) {
            return 'Fully Blocked (Secure)';
        }
        if (!blockPublicAcls && !ignorePublicAcls && !blockPublicPolicy && !restrictPublicBuckets) {
            return 'Fully Allowed (Unsafe)';
        }
        return 'Partially Blocked';
    }

    // Public Block visual class rules
    function getPublicAccessBlockClass(val) {
        if (val.startsWith('Fully Blocked')) return 'status-configured';
        if (val.startsWith('Fully Allowed')) return 'status-public';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-disabled';
    }

    function getPolicyStatusClass(val) {
        if (val === 'Private' || val === 'None (Default Private)') return 'status-private';
        if (val === 'Public') return 'status-public';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-error';
    }

    function getEncryptionClass(val) {
        if (val === 'AES256' || val === 'aws:kms' || val.includes('AES256') || val.includes('kms')) return 'status-configured';
        if (val === 'None') return 'status-disabled';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-error';
    }

    function getCorsClass(val) {
        if (val === 'Not Configured' || val === 'None') return 'status-disabled';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-configured';
    }

    function formatWebsite(val) {
        if (typeof val === 'string') return val;
        if (val && val.indexDocument) {
            return `Enabled (${val.indexDocument})`;
        }
        return 'Disabled';
    }

    function getWebsiteClass(val) {
        if (val === 'Disabled') return 'status-disabled';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-public'; // Static website hosting often implies public objects
    }

    function getLifecycleClass(val) {
        if (val === 'None' || val.startsWith('0')) return 'status-disabled';
        if (val.startsWith('Access Denied')) return 'status-access-denied';
        return 'status-configured';
    }

    // --- UI Update Helpers ---

    function resetDiagnosticStepsUI() {
        diagSteps.forEach(stepEl => {
            updateStepUI(stepEl, 'idle', 'Pending', '');
        });
    }

    function updateStepUI(stepEl, status, badgeText, descText, details = null) {
        const indicator = stepEl.querySelector('.pulse-indicator');
        const badge = stepEl.querySelector('.step-badge');
        const logPanel = stepEl.querySelector('.step-log');
        const stepDesc = stepEl.querySelector('.step-description');

        // Update Pulse Class
        indicator.className = `pulse-indicator status-${status}`;
        
        // Update Badge Text & Class
        badge.textContent = badgeText;
        badge.className = `step-badge badge-${status}`;

        // If logs available, show them
        if (details) {
            logPanel.classList.remove('hidden');
            logPanel.textContent = JSON.stringify(details, null, 2);
            if (status === 'error') {
                logPanel.classList.add('log-error');
            } else {
                logPanel.classList.remove('log-error');
            }
        } else {
            logPanel.classList.add('hidden');
            logPanel.textContent = '';
        }

        // If description text provided, override default description temporarily during execution
        if (descText) {
            stepDesc.textContent = descText;
        }
    }

    function renderOutcomeBanner(results) {
        diagnosticOutcome.classList.remove('hidden');
        
        if (results.fullyFunctional) {
            diagnosticOutcome.className = 'outcome-banner outcome-banner-success';
            outcomeIconContainer.innerHTML = `
                <svg viewBox="0 0 24 24" width="28" height="28" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            `;
            outcomeTitle.textContent = 'S3 Bucket is Fully Functional!';
            outcomeDesc.textContent = `All diagnostic read, list, write, download, and delete operations successfully executed against bucket "${results.bucketName}".`;
        } else {
            diagnosticOutcome.className = 'outcome-banner outcome-banner-error';
            outcomeIconContainer.innerHTML = `
                <svg viewBox="0 0 24 24" width="28" height="28" stroke="currentColor" stroke-width="2.5" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            `;
            outcomeTitle.textContent = 'Bucket Health Check Failed';
            
            // Generate friendly overview message depending on failure point
            let reason = 'Some operations encountered access control or credentials mismatch errors.';
            if (results.tests.connection.status === 'error') {
                reason = 'Connection test failed. Verify S3 credentials, host domain/region, or endpoint config.';
            } else if (results.tests.listObjects.status === 'error') {
                reason = 'Connected, but listing files was denied. Verify Read / s3:ListBucket permissions.';
            } else if (results.tests.uploadObject.status === 'error') {
                reason = 'File uploads failed. Verify Write / s3:PutObject permissions.';
            } else if (results.tests.downloadObject.status === 'error') {
                reason = 'File download failed. Verify s3:GetObject permissions.';
            } else if (results.tests.deleteObject.status === 'error') {
                reason = 'Object deletion failed. Verify s3:DeleteObject permissions.';
            }
            outcomeDesc.textContent = reason;
        }
    }

    function renderEmptyTable(message) {
        fileListBody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state-cell">
                    <div class="empty-state">
                        <svg viewBox="0 0 24 24" width="36" height="36" stroke="currentColor" stroke-width="2" fill="none" class="empty-icon"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        <p>${escapeHTML(message)}</p>
                    </div>
                </td>
            </tr>
        `;
        bucketStats.textContent = '0 Objects (0 B)';
    }

    // --- Helper Utilities ---

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'; // Info default
        if (type === 'success') {
            icon = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
        } else if (type === 'error') {
            icon = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
        } else if (type === 'warning') {
            icon = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
        }

        toast.innerHTML = `
            ${icon}
            <span>${escapeHTML(message)}</span>
        `;
        container.appendChild(toast);

        // Slide out after 3 seconds
        setTimeout(() => {
            toast.classList.add('toast-exit');
            toast.addEventListener('animationend', () => {
                toast.remove();
            });
        }, 3500);
    }

    function formatBytes(bytes, decimals = 2) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    function escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }

    function capitalize(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ==========================================
    // DevSentinel - Multi-Screen Navigation
    // ==========================================
    const navItems = document.querySelectorAll('.nav-item');
    const screenViews = document.querySelectorAll('.screen-view');
    const screenTitle = document.getElementById('screen-title');

    // S3 Modal Controls
    const configModal = document.getElementById('config-modal');
    const openConfigBtn = document.getElementById('open-config-btn');
    const closeConfigBtn = document.getElementById('close-config-btn');

    openConfigBtn.addEventListener('click', () => {
        configModal.classList.remove('hidden');
    });

    closeConfigBtn.addEventListener('click', () => {
        configModal.classList.add('hidden');
    });

    // Close configuration modal on escape or outer click
    configModal.addEventListener('click', (e) => {
        if (e.target === configModal) configModal.classList.add('hidden');
    });

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetScreen = item.getAttribute('data-screen');

            // Switch active link
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Switch active screen view
            screenViews.forEach(view => {
                if (view.id === `screen-${targetScreen}`) {
                    view.classList.add('active');
                } else {
                    view.classList.remove('active');
                }
            });

            // Update Title
            const titleSpan = item.querySelector('span');
            screenTitle.textContent = titleSpan ? titleSpan.textContent : 'DevSentinel';

            // Auto-trigger screens actions
            if (targetScreen === 'cors') {
                triggerCorsLoad();
            } else if (targetScreen === 'sdk') {
                updateCodeSnippet();
            } else if (targetScreen === 'iam') {
                // Populate bucket name if S3 is active
                const iamBucketInput = document.getElementById('iam-bucket-name');
                if (isConfigured && activeBucketDisplay.textContent.includes('s3://')) {
                    const bucket = activeBucketDisplay.textContent.replace('s3://', '').split(' ')[0];
                    if (bucket && !iamBucketInput.value) {
                        iamBucketInput.value = bucket;
                    }
                }
            }
        });
    });


    // ==========================================
    // 1. S3 CORS Configurator
    // ==========================================
    const fetchCorsBtn = document.getElementById('fetch-cors-btn');
    const saveCorsBtn = document.getElementById('save-cors-btn');
    const corsJsonEditor = document.getElementById('cors-json-editor');
    const corsPresetAllowAll = document.getElementById('cors-preset-allow-all');
    const corsPresetLocalhost = document.getElementById('cors-preset-localhost');
    const corsPresetClear = document.getElementById('cors-preset-clear');

    async function triggerCorsLoad() {
        if (!isConfigured) {
            corsJsonEditor.value = '// S3 bucket is unconfigured. Please configure S3 settings first.';
            corsJsonEditor.disabled = true;
            saveCorsBtn.disabled = true;
            return;
        }

        corsJsonEditor.disabled = false;
        corsJsonEditor.value = '// Loading S3 CORS configuration...';
        
        try {
            const res = await fetch('/api/cors');
            const data = await res.json();
            if (data.success) {
                corsJsonEditor.value = JSON.stringify(data.corsRules, null, 2);
                saveCorsBtn.disabled = false;
            } else {
                showToast(`Failed to load CORS: ${data.message}`, 'error');
                corsJsonEditor.value = `// Error loading CORS: ${data.message}`;
            }
        } catch (err) {
            corsJsonEditor.value = `// Connection Error: ${err.message}`;
        }
    }

    fetchCorsBtn.addEventListener('click', () => triggerCorsLoad());

    corsPresetAllowAll.addEventListener('click', () => {
        if (!isConfigured) return;
        const allowAll = [
            {
                "AllowedHeaders": ["*"],
                "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
                "AllowedOrigins": ["*"],
                "ExposeHeaders": ["ETag"]
            }
        ];
        corsJsonEditor.value = JSON.stringify(allowAll, null, 2);
    });

    corsPresetLocalhost.addEventListener('click', () => {
        if (!isConfigured) return;
        const localhost = [
            {
                "AllowedHeaders": ["*"],
                "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
                "AllowedOrigins": ["http://localhost:3000", "http://localhost:5173", "http://localhost:3001"],
                "ExposeHeaders": ["ETag"]
            }
        ];
        corsJsonEditor.value = JSON.stringify(localhost, null, 2);
    });

    corsPresetClear.addEventListener('click', () => {
        if (!isConfigured) return;
        corsJsonEditor.value = '[]';
    });

    saveCorsBtn.addEventListener('click', async () => {
        try {
            const rules = JSON.parse(corsJsonEditor.value);
            saveCorsBtn.disabled = true;
            saveCorsBtn.textContent = 'Saving...';

            const res = await fetch('/api/cors', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ corsRules: rules })
            });
            const data = await res.json();

            if (data.success) {
                showToast('CORS settings saved successfully.', 'success');
                runBucketStatusAudit(); // Refresh configuration audits
            } else {
                showToast(`Failed to save CORS settings: ${data.message}`, 'error');
            }
        } catch (err) {
            showToast(`Invalid CORS JSON format: ${err.message}`, 'error');
        } finally {
            saveCorsBtn.disabled = false;
            saveCorsBtn.textContent = 'Save CORS Settings';
        }
    });


    // ==========================================
    // 2. IAM Policy Generator
    // ==========================================
    const iamBucketName = document.getElementById('iam-bucket-name');
    const iamPermRead = document.getElementById('iam-perm-read');
    const iamPermList = document.getElementById('iam-perm-list');
    const iamPermWrite = document.getElementById('iam-perm-write');
    const iamPermDelete = document.getElementById('iam-perm-delete');
    const iamPermAudit = document.getElementById('iam-perm-audit');
    const generateIamBtn = document.getElementById('generate-iam-btn');
    const copyIamBtn = document.getElementById('copy-iam-btn');
    const iamJsonOutput = document.getElementById('iam-json-output');

    generateIamBtn.addEventListener('click', () => {
        const bucket = iamBucketName.value.trim() || 'my-bucket-name';
        const actions = [];
        
        if (iamPermRead.checked) {
            actions.push("s3:GetObject", "s3:GetObjectVersion", "s3:GetBucketLocation");
        }
        if (iamPermList.checked) {
            actions.push("s3:ListBucket", "s3:ListBucketVersions");
        }
        if (iamPermWrite.checked) {
            actions.push("s3:PutObject", "s3:PutObjectAcl");
        }
        if (iamPermDelete.checked) {
            actions.push("s3:DeleteObject", "s3:DeleteObjectVersion");
        }
        if (iamPermAudit.checked) {
            actions.push(
                "s3:GetBucketVersioning",
                "s3:GetBucketEncryption",
                "s3:GetBucketCORS",
                "s3:GetBucketWebsite",
                "s3:GetBucketLifecycleConfiguration",
                "s3:GetBucketPolicyStatus"
            );
        }

        if (actions.length === 0) {
            iamJsonOutput.textContent = '// Please select at least one permission rule.';
            return;
        }

        const policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Action": actions,
                    "Resource": [
                        `arn:aws:s3:::${bucket}`,
                        `arn:aws:s3:::${bucket}/*`
                    ]
                }
            ]
        };

        iamJsonOutput.textContent = JSON.stringify(policy, null, 2);
    });

    copyIamBtn.addEventListener('click', () => {
        copyTextToClipboard(iamJsonOutput.textContent, 'IAM Policy JSON copied.');
    });


    // ==========================================
    // 3. AWS SDK Code Snippets
    // ==========================================
    const sdkLang = document.getElementById('sdk-lang');
    const sdkOperation = document.getElementById('sdk-operation');
    const sdkCodeOutput = document.getElementById('sdk-code-output');
    const copySdkBtn = document.getElementById('copy-sdk-btn');

    function updateCodeSnippet() {
        const lang = sdkLang.value;
        const op = sdkOperation.value;
        
        let bucket = 'my-bucket-name';
        let region = 'us-east-1';

        if (isConfigured && activeBucketDisplay.textContent.includes('s3://')) {
            bucket = activeBucketDisplay.textContent.replace('s3://', '').split(' ')[0];
            // Fetch region from details if possible
            const match = activeBucketDisplay.textContent.match(/\(([^)]+)\)/);
            if (match) region = match[1];
        }

        let snippet = '';

        if (lang === 'nodejs') {
            if (op === 'init') {
                snippet = `// AWS SDK v3 Node.js Initialization
const { S3Client } = require("@aws-sdk/client-s3");

const s3Client = new S3Client({
  region: "${region}",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});`;
            } else if (op === 'list') {
                snippet = `const { ListObjectsV2Command } = require("@aws-sdk/client-s3");

async function listFiles() {
  try {
    const data = await s3Client.send(new ListObjectsV2Command({
      Bucket: "${bucket}"
    }));
    console.log("Files:", data.Contents.map(file => file.Key));
  } catch (err) {
    console.error("Listing error:", err);
  }
}`;
            } else if (op === 'upload') {
                snippet = `const { PutObjectCommand } = require("@aws-sdk/client-s3");
const fs = require("fs");

async function uploadFile(key, filePath) {
  const fileStream = fs.createReadStream(filePath);
  try {
    await s3Client.send(new PutObjectCommand({
      Bucket: "${bucket}",
      Key: key,
      Body: fileStream
    }));
    console.log("File uploaded successfully.");
  } catch (err) {
    console.error("Upload error:", err);
  }
}`;
            } else if (op === 'presign') {
                snippet = `const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

async function generateDownloadUrl(key) {
  const command = new GetObjectCommand({
    Bucket: "${bucket}",
    Key: key
  });
  
  // Expires in 1 hour (3600 seconds)
  const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
  console.log("Pre-signed Download Link:", url);
  return url;
}`;
            } else if (op === 'delete') {
                snippet = `const { DeleteObjectCommand } = require("@aws-sdk/client-s3");

async function deleteFile(key) {
  try {
    await s3Client.send(new DeleteObjectCommand({
      Bucket: "${bucket}",
      Key: key
    }));
    console.log("Deleted key successfully.");
  } catch (err) {
    console.error("Deletion error:", err);
  }
}`;
            }
        } else if (lang === 'python') {
            if (op === 'init') {
                snippet = `# AWS S3 Connection using Boto3 SDK
import boto3
import os

s3_client = boto3.client(
    's3',
    region_name='${region}',
    aws_access_key_id=os.environ.get('AWS_ACCESS_KEY_ID'),
    aws_secret_access_key=os.environ.get('AWS_SECRET_ACCESS_KEY')
)`;
            } else if (op === 'list') {
                snippet = `def list_bucket_objects():
    try:
        response = s3_client.list_objects_v2(Bucket='${bucket}')
        if 'Contents' in response:
            for obj in response['Contents']:
                print(obj['Key'])
    except Exception as e:
        print(f"Error listing files: {e}")`;
            } else if (op === 'upload') {
                snippet = `def upload_file_payload(file_path, key):
    try:
        s3_client.upload_file(file_path, '${bucket}', key)
        print("Upload succeeded.")
    except Exception as e:
        print(f"Upload error: {e}")`;
            } else if (op === 'presign') {
                snippet = `def generate_presigned_download(key, expiration=3600):
    try:
        url = s3_client.generate_presigned_url(
            'get_object',
            Params={'Bucket': '${bucket}', 'Key': key},
            ExpiresIn=expiration
        )
        print("Download link:", url)
        return url
    except Exception as e:
        print(f"Presigning error: {e}")`;
            } else if (op === 'delete') {
                snippet = `def delete_s3_object(key):
    try:
        s3_client.delete_object(Bucket='${bucket}', Key=key)
        print("Deleted object successfully.")
    except Exception as e:
        print(f"Deletion error: {e}")`;
            }
        } else if (lang === 'golang') {
            if (op === 'init') {
                snippet = `// AWS SDK v2 Go Client initialization
package main

import (
	"context"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

func initS3Client() *s3.Client {
	cfg, err := config.LoadDefaultConfig(context.TODO(), config.WithRegion("${region}"))
	if err != nil {
		panic(err)
	}
	return s3.NewFromConfig(cfg)
}`;
            } else if (op === 'list') {
                snippet = `import (
	"context"
	"fmt"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

func ListFiles(client *s3.Client) {
	output, err := client.ListObjectsV2(context.TODO(), &s3.ListObjectsV2Input{
		Bucket: aws.String("${bucket}"),
	})
	if err != nil {
		fmt.Println("Listing failed:", err)
		return
	}
	for _, object := range output.Contents {
		fmt.Println(*object.Key)
	}
}`;
            } else if (op === 'upload') {
                snippet = `import (
	"context"
	"os"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

func UploadFile(client *s3.Client, key, filepath string) error {
	file, err := os.Open(filepath)
	if err != nil {
		return err
	}
	defer file.Close()

	_, err = client.PutObject(context.TODO(), &s3.PutObjectInput{
		Bucket: aws.String("${bucket}"),
		Key:    aws.String(key),
		Body:   file,
	})
	return err
}`;
            } else if (op === 'presign') {
                snippet = `import (
	"context"
	"time"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

func GetPresignedUrl(client *s3.Client, key string) (string, error) {
	presignClient := s3.NewPresignClient(client)
	
	request, err := presignClient.PresignGetObject(context.TODO(), &s3.GetObjectInput{
		Bucket: aws.String("${bucket}"),
		Key:    aws.String(key),
	}, s3.WithPresignExpires(time.Hour))
	
	if err != nil {
		return "", err
	}
	return request.URL, nil
}`;
            } else if (op === 'delete') {
                snippet = `import (
	"context"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

func DeleteFile(client *s3.Client, key string) error {
	_, err := client.DeleteObject(context.TODO(), &s3.DeleteObjectInput{
		Bucket: aws.String("${bucket}"),
		Key:    aws.String(key),
	})
	return err
}`;
            }
        } else if (lang === 'curl') {
            if (op === 'init') {
                snippet = `# Shell Environment variables to run S3 API calls
export AWS_ACCESS_KEY_ID="your_access_key"
export AWS_SECRET_ACCESS_KEY="your_secret_key"
export S3_BUCKET="${bucket}"
export S3_REGION="${region}"`;
            } else if (op === 'list') {
                snippet = `# List objects via S3 REST API (Requires AWS Signature V4 headers, curl is usually run with aws-cli instead)
aws s3 api list-objects-v2 --bucket ${bucket} --region ${region}`;
            } else if (op === 'upload') {
                snippet = `# Upload a local file via AWS CLI
aws s3 cp localfile.txt s3://${bucket}/remote-file.txt --region ${region}

# Direct HTTP PUT Upload using pre-signed URL:
curl -X PUT -T localfile.txt "https://${bucket}.s3.${region}.amazonaws.com/remote-file.txt?Signature=..."`;
            } else if (op === 'presign') {
                snippet = `# Generate a pre-signed link with AWS CLI (valid for 1 hour / 3600 seconds)
aws s3 presign s3://${bucket}/filename.ext --expires-in 3600 --region ${region}`;
            } else if (op === 'delete') {
                snippet = `# Delete object with AWS CLI
aws s3 rm s3://${bucket}/filename.ext --region ${region}`;
            }
        }

        sdkCodeOutput.textContent = snippet;
    }

    sdkLang.addEventListener('change', updateCodeSnippet);
    sdkOperation.addEventListener('change', updateCodeSnippet);
    
    copySdkBtn.addEventListener('click', () => {
        copyTextToClipboard(sdkCodeOutput.textContent, 'Code snippet copied.');
    });


    // ==========================================
    // 4. JSON Validator & Formatter
    // ==========================================
    const jsonFormat2 = document.getElementById('json-format-2');
    const jsonMinify = document.getElementById('json-minify');
    const jsonClear = document.getElementById('json-clear');
    const jsonInputEditor = document.getElementById('json-input-editor');
    const copyJsonBtn = document.getElementById('copy-json-btn');
    const jsonStatusAlert = document.getElementById('json-status-alert');
    const jsonAlertIcon = document.getElementById('json-alert-icon');
    const jsonAlertTitle = document.getElementById('json-alert-title');
    const jsonAlertDesc = document.getElementById('json-alert-desc');
    const jsonOutputContainer = document.getElementById('json-output-container');

    function validateJSON() {
        const val = jsonInputEditor.value.trim();
        if (!val) {
            jsonStatusAlert.classList.add('hidden');
            jsonOutputContainer.textContent = 'Resulting JSON or compiler logs will appear here...';
            return;
        }

        try {
            const parsed = JSON.parse(val);
            jsonStatusAlert.className = 'outcome-banner json-valid';
            jsonStatusAlert.classList.remove('hidden');
            jsonAlertIcon.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
            jsonAlertTitle.textContent = 'JSON Validation Succeeded';
            jsonAlertDesc.textContent = 'Code contains perfectly formed and formatted JavaScript Object Notation syntax rules.';
            
            return parsed;
        } catch (err) {
            jsonStatusAlert.className = 'outcome-banner json-invalid';
            jsonStatusAlert.classList.remove('hidden');
            jsonAlertIcon.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
            jsonAlertTitle.textContent = 'JSON Parsing Error';
            jsonAlertDesc.textContent = err.message;
            jsonOutputContainer.textContent = `Syntax Error Log:\n-----------------\n${err.stack || err.message}`;
            return null;
        }
    }

    jsonInputEditor.addEventListener('input', () => {
        const parsed = validateJSON();
        if (parsed) {
            jsonOutputContainer.textContent = JSON.stringify(parsed, null, 2);
        }
    });

    jsonFormat2.addEventListener('click', () => {
        const parsed = validateJSON();
        if (parsed) {
            const formatted = JSON.stringify(parsed, null, 2);
            jsonInputEditor.value = formatted;
            jsonOutputContainer.textContent = formatted;
        }
    });

    jsonMinify.addEventListener('click', () => {
        const parsed = validateJSON();
        if (parsed) {
            const minified = JSON.stringify(parsed);
            jsonInputEditor.value = minified;
            jsonOutputContainer.textContent = minified;
        }
    });

    jsonClear.addEventListener('click', () => {
        jsonInputEditor.value = '';
        jsonOutputContainer.textContent = 'Resulting JSON or compiler logs will appear here...';
        jsonStatusAlert.classList.add('hidden');
    });

    copyJsonBtn.addEventListener('click', () => {
        copyTextToClipboard(jsonOutputContainer.textContent, 'JSON output buffer copied.');
    });


    // ==========================================
    // 5. JWT Debugger
    // ==========================================
    const jwtInputToken = document.getElementById('jwt-input-token');
    const jwtDecodedHeader = document.getElementById('jwt-decoded-header');
    const jwtDecodedPayload = document.getElementById('jwt-decoded-payload');
    const jwtSigBadge = document.getElementById('jwt-sig-badge');

    function base64urlDecode(str) {
        str = str.replace(/-/g, '+').replace(/_/g, '/');
        while (str.length % 4) {
            str += '=';
        }
        return decodeURIComponent(atob(str).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
    }

    jwtInputToken.addEventListener('input', () => {
        const token = jwtInputToken.value.trim();
        if (!token) {
            jwtDecodedHeader.textContent = '{}';
            jwtDecodedPayload.textContent = '{}';
            jwtSigBadge.className = 'signature-info-badge';
            jwtSigBadge.textContent = 'No Token Loaded';
            return;
        }

        const parts = token.split('.');
        if (parts.length !== 3) {
            jwtDecodedHeader.textContent = '// Invalid JWT Format. Must contain 3 dot-separated Base64 segments.';
            jwtDecodedPayload.textContent = '{}';
            jwtSigBadge.className = 'signature-info-badge signature-expired';
            jwtSigBadge.textContent = 'Invalid Structure';
            return;
        }

        try {
            const headerDec = base64urlDecode(parts[0]);
            const headerObj = JSON.parse(headerDec);
            jwtDecodedHeader.textContent = JSON.stringify(headerObj, null, 2);

            const payloadDec = base64urlDecode(parts[1]);
            const payloadObj = JSON.parse(payloadDec);
            jwtDecodedPayload.textContent = JSON.stringify(payloadObj, null, 2);

            if (payloadObj && payloadObj.exp) {
                const curTimeSec = Math.floor(Date.now() / 1000);
                const expTime = payloadObj.exp;
                const diffMin = Math.round((expTime - curTimeSec) / 60);

                if (diffMin < 0) {
                    jwtSigBadge.className = 'signature-info-badge signature-expired';
                    jwtSigBadge.textContent = `Expired ${Math.abs(diffMin)} minutes ago (exp: ${new Date(expTime * 1000).toLocaleString()})`;
                } else {
                    jwtSigBadge.className = 'signature-info-badge signature-verified';
                    jwtSigBadge.textContent = `Active (Expires in ${diffMin} minutes - exp: ${new Date(expTime * 1000).toLocaleString()})`;
                }
            } else {
                jwtSigBadge.className = 'signature-info-badge signature-verified';
                jwtSigBadge.textContent = 'Signature decoded (No expiration claim)';
            }
        } catch (err) {
            jwtDecodedHeader.textContent = `// Decoding Error: ${err.message}`;
            jwtDecodedPayload.textContent = '{}';
            jwtSigBadge.className = 'signature-info-badge signature-expired';
            jwtSigBadge.textContent = 'Malformed Base64 payload details.';
        }
    });


    // ==========================================
    // 6. Base64 Converter
    // ==========================================
    const b64RawText = document.getElementById('b64-raw-text');
    const b64EncodeBtn = document.getElementById('b64-encode-btn');
    const b64DecodeBtn = document.getElementById('b64-decode-btn');
    const b64OutputContainer = document.getElementById('b64-output-container');
    const copyB64Btn = document.getElementById('copy-b64-btn');
    
    const b64TabBtns = document.querySelectorAll('.b64-tab-btn');
    const b64TextPanel = document.getElementById('b64-text-panel');
    const b64FilePanel = document.getElementById('b64-file-panel');
    const b64FileInput = document.getElementById('b64-file-input');
    const b64Dropzone = document.getElementById('b64-dropzone');
    const b64FileBadge = document.getElementById('b64-file-badge');
    const b64FileInfo = document.getElementById('b64-file-info');

    b64TabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            b64TabBtns.forEach(b => {
                b.classList.remove('btn-primary');
                b.classList.add('btn-secondary');
            });
            btn.classList.add('btn-primary');
            btn.classList.remove('btn-secondary');

            const tab = btn.getAttribute('data-tab');
            if (tab === 'text') {
                b64TextPanel.classList.remove('hidden');
                b64FilePanel.classList.add('hidden');
            } else {
                b64TextPanel.classList.add('hidden');
                b64FilePanel.classList.remove('hidden');
            }
        });
    });

    b64EncodeBtn.addEventListener('click', () => {
        const text = b64RawText.value;
        try {
            const encoded = btoa(unescape(encodeURIComponent(text)));
            b64OutputContainer.value = encoded;
        } catch (err) {
            showToast('Failed to encode string to Base64.', 'error');
        }
    });

    b64DecodeBtn.addEventListener('click', () => {
        const b64 = b64RawText.value.trim();
        if (!b64) return;
        try {
            const decoded = decodeURIComponent(escape(atob(b64)));
            b64OutputContainer.value = decoded;
        } catch (err) {
            showToast('Malformed Base64 character code detected.', 'error');
        }
    });

    b64Dropzone.addEventListener('click', () => b64FileInput.click());

    b64FileInput.addEventListener('change', () => {
        if (b64FileInput.files.length) {
            handleBase64File(b64FileInput.files[0]);
        }
    });

    ['dragenter', 'dragover'].forEach(name => {
        b64Dropzone.addEventListener(name, (e) => {
            e.preventDefault();
            b64Dropzone.classList.add('dragover');
        });
    });

    ['dragleave', 'drop'].forEach(name => {
        b64Dropzone.addEventListener(name, (e) => {
            e.preventDefault();
            b64Dropzone.classList.remove('dragover');
        });
    });

    b64Dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        const files = e.dataTransfer.files;
        if (files.length) {
            handleBase64File(files[0]);
        }
    });

    function handleBase64File(file) {
        const reader = new FileReader();
        b64FileInfo.textContent = `${file.name} (${formatBytes(file.size)})`;
        document.getElementById('b64-file-preview').classList.remove('hidden');
        reader.onload = (e) => {
            b64OutputContainer.value = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    copyB64Btn.addEventListener('click', () => {
        copyTextToClipboard(b64OutputContainer.value, 'Base64 data buffer copied.');
    });


    // ==========================================
    // 7. Regex Tester
    // ==========================================
    const regexPattern = document.getElementById('regex-pattern');
    const regexFlags = document.getElementById('regex-flags');
    const regexTestText = document.getElementById('regex-test-text');
    const regexStats = document.getElementById('regex-stats');
    const regexHighlightedOutput = document.getElementById('regex-highlighted-output');

    function runRegexEvaluation() {
        const patternStr = regexPattern.value;
        const flagsStr = regexFlags.value;
        const testStr = regexTestText.value;

        if (!patternStr) {
            regexHighlightedOutput.textContent = 'Waiting for valid regular expression and test string...';
            regexStats.textContent = '0 Matches found';
            return;
        }

        try {
            const globalFlags = flagsStr.includes('g') ? flagsStr : flagsStr + 'g';
            const regex = new RegExp(patternStr, globalFlags);
            
            if (patternStr === '') {
                regexHighlightedOutput.textContent = testStr;
                regexStats.textContent = '0 Matches found';
                return;
            }

            let outputHtml = '';
            let lastIndex = 0;
            let match;
            let matchCount = 0;
            let iterations = 0;

            while ((match = regex.exec(testStr)) !== null && iterations < 2000) {
                iterations++;
                matchCount++;

                // Add preceding unmatched text (escaped)
                outputHtml += escapeHTML(testStr.substring(lastIndex, match.index));

                // Add matched text (escaped & wrapped)
                outputHtml += `<span class="regex-match-highlight">${escapeHTML(match[0])}</span>`;

                lastIndex = regex.lastIndex;

                // Avoid infinite loops with zero-length matches (e.g. ^ or \b)
                if (match[0].length === 0) {
                    regex.lastIndex++;
                }
            }

            // Append remaining text (escaped)
            outputHtml += escapeHTML(testStr.substring(lastIndex));
            regexHighlightedOutput.innerHTML = outputHtml;
            regexStats.textContent = `${matchCount} Match(es) found`;

        } catch (err) {
            regexStats.textContent = 'Regex Compiler Error';
            regexHighlightedOutput.textContent = `Failed compilation: ${err.message}`;
        }
    }

    [regexPattern, regexFlags, regexTestText].forEach(el => {
        el.addEventListener('input', runRegexEvaluation);
    });


    // --- Global Clipboard Helper ---
    function copyTextToClipboard(text, successMsg) {
        if (!navigator.clipboard) {
            const textArea = document.createElement("textarea");
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                showToast(successMsg, 'success');
            } catch (err) {
                showToast('Unable to copy text to clipboard.', 'error');
            }
            document.body.removeChild(textArea);
            return;
        }

        navigator.clipboard.writeText(text).then(() => {
            showToast(successMsg, 'success');
        }).catch(err => {
            showToast('Unable to copy text to clipboard.', 'error');
        });
    }
});
