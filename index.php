<?php
// Security Headers
header("X-Frame-Options: DENY");
header("X-Content-Type-Options: nosniff");
header("X-XSS-Protection: 1; mode=block");
header("Content-Security-Policy: default-src 'self' https://cdnjs.cloudflare.com https://fonts.googleapis.com https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com; font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; img-src 'self' data:;");
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <meta name="description" content="Enterprise-Grade Network Topology Simulator - Build, Visualize and Secure your Network.">
  <meta name="theme-color" content="#0f172a">
  <title>NetworkSim | Enterprise Topology Designer</title>
  
  <!-- Preconnect to Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <link rel="stylesheet" href="style.css?v=33">
</head>
<body>
  <div class="app-wrapper">
    <header class="header">
      <div class="logo">
        <button id="menuToggle" class="menu-toggle" aria-label="Toggle Menu">
          <i class="fas fa-bars"></i>
        </button>
        <div class="logo-icon" title="NetworkSim">
          <svg viewBox="0 0 36 36" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M18 9L9 23M18 9L27 23M9 23H27" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="18" cy="9" r="3.6" fill="#ffffff"/>
            <circle cx="9" cy="23" r="3.6" fill="#7dd3fc"/>
            <circle cx="27" cy="23" r="3.6" fill="#c4b5fd"/>
          </svg>
        </div>
        <h1>NetworkSim</h1>
      </div>
    </header>

    <main class="container">
      <aside class="sidebar">
        <div class="sidebar-section">
          <h2><i class="fas fa-microchip"></i> Node Library</h2>
          <div class="component-grid">
            <div class="component" draggable="true" data-type="server" role="button" aria-label="Add Server">
              <i class="fas fa-server"></i>
              <span>Server</span>
            </div>
            <div class="component" draggable="true" data-type="router" role="button" aria-label="Add Router">
              <i class="fas fa-diagram-project"></i>
              <span>Router</span>
            </div>
            <div class="component" draggable="true" data-type="switch" role="button" aria-label="Add Switch">
              <i class="fas fa-ethernet"></i>
              <span>Switch</span>
            </div>
            <div class="component" draggable="true" data-type="pc" role="button" aria-label="Add PC">
              <i class="fas fa-desktop"></i>
              <span>PC</span>
            </div>
            <div class="component" draggable="true" data-type="accesspoint" role="button" aria-label="Add Access Point">
              <i class="fas fa-wifi"></i>
              <span>Access Point</span>
            </div>
            <div class="component" draggable="true" data-type="firewall" role="button" aria-label="Add Firewall">
              <i class="fas fa-shield-halved"></i>
              <span>Firewall</span>
            </div>
            <div class="component" draggable="true" data-type="cloud" role="button" aria-label="Add Cloud">
              <i class="fas fa-cloud"></i>
              <span>Cloud</span>
            </div>
            <div class="component" draggable="true" data-type="modem" role="button" aria-label="Add Modem">
              <i class="fas fa-satellite-dish"></i>
              <span>Modem</span>
            </div>
            <div class="component" draggable="true" data-type="printer" role="button" aria-label="Add Printer">
              <i class="fas fa-print"></i>
              <span>Printer</span>
            </div>
            <div class="component" draggable="true" data-type="phone" role="button" aria-label="Add IP Phone">
              <i class="fas fa-phone"></i>
              <span>IP Phone</span>
            </div>
          </div>
          <button id="linkBtn" class="cable-btn" title="Click two nodes to auto-connect the right cable">
            <i class="fas fa-plug"></i>
            <span>Connect Cable</span>
          </button>
        </div>
        
        <div class="sidebar-section help-section">
          <h3><i class="fas fa-lightbulb"></i> Instructions</h3>
          <ul class="help-list">
            <li><i class="fas fa-plus"></i> Drag nodes to canvas</li>
            <li><i class="fas fa-mouse-pointer"></i> Drag nodes to reposition</li>
            <li><i class="fas fa-link"></i> Use Connect Cable to link</li>
            <li><i class="fas fa-pen"></i> Click node to open config</li>
            <li><i class="fas fa-times-circle"></i> Double-click to close config</li>
          </ul>
        </div>
      </aside>

      <div class="canvas-area">
        <canvas id="networkCanvas"></canvas>

        <div class="canvas-overlay">
          <div class="top-controls">
            <div class="metrics-panel">
              <div class="metric">
                <span class="label">Nodes</span>
                <span id="deviceCount" class="value">0</span>
              </div>
              <div class="metric-divider"></div>
              <div class="metric">
                <span class="label">Links</span>
                <span id="connectionCount" class="value">0</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Node Properties Sidebar -->
        <aside id="propertiesPanel" class="properties-panel">
          <div class="panel-header">
            <h3><i class="fas fa-cog"></i> Configuration</h3>
            <button id="closeProperties" class="close-btn"><i class="fas fa-times"></i></button>
          </div>
          <div class="panel-content">
            <div class="tabs">
              <button class="tab-btn active" data-tab="general">General</button>
              <button class="tab-btn" data-tab="security">Security</button>
            </div>
            
            <div class="tab-content" id="generalTab">
              <div class="input-group">
                <label for="nodeName">Node Name</label>
                <input type="text" id="nodeName" placeholder="Enter name...">
              </div>
              <div class="input-group">
                <label for="nodeIP">IP Address</label>
                <input type="text" id="nodeIP" placeholder="192.168.1.1">
              </div>
              <div class="input-group">
                <label for="nodeSubnet">Subnet Mask</label>
                <input type="text" id="nodeSubnet" value="255.255.255.0">
              </div>
            </div>

            <div class="tab-content hidden" id="securityTab">
              <div class="security-toggle">
                <label>Encryption</label>
                <input type="checkbox" id="nodeEncrypt">
              </div>
              <div class="firewall-rules hidden" id="firewallSection">
                <label>Access Control List (ACL)</label>
                <div id="aclList" class="acl-list"></div>
                <button id="addRule" class="secondary-btn">+ Add Rule</button>
              </div>
            </div>

            <div class="status-indicator">
              <span class="label">Uptime:</span>
              <span id="nodeUptime" class="value online">99.9%</span>
            </div>
            <button id="saveProperties" class="save-btn">Apply Config</button>
          </div>
        </aside>

        <!-- Network Console (Cisco IOS-style CLI) -->
        <div id="networkConsole" class="network-console">
          <div class="console-header">
            <div class="console-header-left">
              <span><i class="fas fa-terminal"></i> CLI Terminal</span>
              <span id="consoleDeviceBadge" class="console-device-badge">Core RT</span>
            </div>
            <button id="clearConsole" title="Clear Terminal"><i class="fas fa-ban"></i></button>
          </div>
          <div class="console-body">
            <div id="consoleLogs" class="console-logs"></div>
            <div class="console-input-bar">
              <span id="consolePrompt" class="console-prompt">Core-RT&gt;</span>
              <input type="text" id="consoleInput" class="console-input" placeholder="Type ? for commands..." autocomplete="off" spellcheck="false">
            </div>
          </div>
        </div>

        <!-- Notifications -->
        <div id="notificationContainer" class="notification-container"></div>
      </div>
    </main>
  </div>

  <script src="main.js?v=32"></script>
</body>
</html>

