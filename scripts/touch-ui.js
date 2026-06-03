// This script updates the timestamp on ui.html to ensure Figma loads the latest version
const fs = require('fs');
const path = require('path');

const uiHtmlPath = path.join(__dirname, '..', 'ui.html');
if (fs.existsSync(uiHtmlPath)) {
  // Read the current content
  const content = fs.readFileSync(uiHtmlPath, 'utf8');
  
  // Write it back (this updates the timestamp)
  fs.writeFileSync(uiHtmlPath, content);
  
  console.log(`Updated timestamp on ${uiHtmlPath}`);
  console.log('The ui.html file should now be reloaded by Figma with your changes!');
} else {
  console.error(`File not found: ${uiHtmlPath}`);
} 