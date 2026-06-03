import React, { useState, useEffect, useRef } from 'react';
import Modal from '../../../components/ui/Modal';
import ConfirmModal from '../../../components/ui/ConfirmModal';
import { useTokensStore } from '../../../store';
import { convertGlobalToTokenStudio } from '../../export/utils/convertToTokenStudio';
import { importFromTokenStudioJson } from '../utils/tokenStudioImport';
import figmaService from '../../../services/figmaService';
import AceEditor from 'react-ace';

// Imports for JSON support
import 'ace-builds/src-noconflict/mode-json';
import 'ace-builds/src-noconflict/theme-monokai';
import 'ace-builds/src-noconflict/theme-textmate';
import 'ace-builds/src-noconflict/ext-language_tools';

interface TokenStudioModalProps {
  open: boolean;
  onClose: () => void;
}

const TokenStudioModal: React.FC<TokenStudioModalProps> = ({ open, onClose }) => {
  const [jsonText, setJsonText] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const store = useTokensStore();
  const { activeTheme } = store;
  const isDarkTheme = activeTheme === 'dark';
  
  // Using textmate as the only theme for light mode
  const lightCodeTheme = 'textmate';

  useEffect(() => {
    if (open) {
      // When the modal window opens, generate JSON for Token Studio
      try {
        const tokenStudioData = convertGlobalToTokenStudio(store.global, { 
          light: true, 
          dark: true 
        });
        setJsonText(JSON.stringify(tokenStudioData, null, 2));
        setError(null);
      } catch (err) {
        console.error('Error generating Token Studio JSON:', err);
        setError('Error generating Token Studio JSON');
      }
    }
  }, [open, store.global]);

  // Fallback copy method via temporary input element
  const fallbackCopyToClipboard = (text: string) => {
    try {
      // Creating temporary element
      const textArea = document.createElement('textarea');
      textArea.value = text;
      
      // Hiding element visually
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      // Trying to copy text
      const successful = document.execCommand('copy');
      
      // Removing temporary element
      document.body.removeChild(textArea);
      
      if (successful) {
        console.log('JSON copied via fallback method');
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
        
        // Send notification to Figma
        parent.postMessage({
          pluginMessage: {
            type: 'NOTIFY',
            message: 'Copied',
            timeout: 2000
          }
        }, '*');
      } else {
        console.error('Failed to copy via fallback');
        setError('Failed to copy to clipboard');
      }
    } catch (err) {
      console.error('Error when using fallback method:', err);
      setError('Failed to copy to clipboard');
    }
  };

  const handleCopyToClipboard = () => {
    try {
      // Main modern method
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(jsonText)
          .then(() => {
            // Show the user that the text has been copied
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
            
            // Send notification to Figma
            parent.postMessage({
              pluginMessage: {
                type: 'NOTIFY',
                message: 'Copied',
                timeout: 2000
              }
            }, '*');
          })
          .catch(err => {
            console.error('Error copying JSON via clipboard API:', err);
            // Using fallback method when error
            fallbackCopyToClipboard(jsonText);
          });
      } else {
        // Fallback method for older browsers or contexts without clipboard API access
        fallbackCopyToClipboard(jsonText);
      }
    } catch (error) {
      console.error('Error when copying:', error);
      setError('Failed to copy to clipboard');
    }
  };

  const handleExportJSON = () => {
    try {
      // Create downloadable JSON file
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      // Add date to filename
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const filename = `token-studio-${dateStr}.json`;
      
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      
      // Clean up resources
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        // Send message to show Figma toast about successful export
        parent.postMessage({
          pluginMessage: {
            type: 'EXPORT_COMPLETED',
            message: 'Tokens exported successfully to JSON!'
          }
        }, '*');
        
        // Close modal window
        onClose();
      }, 100);
    } catch (err) {
      console.error('Failed to export JSON:', err);
      setError('Failed to export JSON file');
    }
  };

  const handleApply = () => {
    try {
      // Try to parse JSON and import it
      const jsonData = JSON.parse(jsonText);
      const result = importFromTokenStudioJson(jsonData);
      
      if (result.success) {
        // Send message to select the first palette
        parent.postMessage({ 
          pluginMessage: { 
            type: 'SELECT_FIRST_PALETTE'
          } 
        }, '*');
        
        // Send message to show Figma toast about successful import
        parent.postMessage({
          pluginMessage: {
            type: 'IMPORT_COMPLETED',
            message: 'Token Studio JSON successfully applied!'
          }
        }, '*');
        
        // Close modal window
        onClose();
      } else {
        // Set error message from import result
        setError(result.message || 'Failed to import JSON. Invalid format or structure.');
      }
    } catch (err) {
      console.error('Failed to apply Token Studio JSON:', err);
      setError('Invalid JSON format. Please check the data structure.');
    }
  };

  // Function to show confirmation modal before restarting the plugin
  const handleResetClick = () => {
    setShowResetConfirm(true);
  };
  
  // Function to restart the plugin
  const handleReset = () => {
    // Send message to restart the plugin
    parent.postMessage({ 
      pluginMessage: { 
        type: 'CLOSE_PLUGIN',
        shouldRestart: true
      } 
    }, '*');
  };

  return (
    <>
      <Modal 
        isOpen={open} 
        onClose={onClose} 
        title="Token Studio JSON"
        width={460}
        className={isDarkTheme ? 'dark' : ''}
      >
        <div 
          style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            boxSizing: 'border-box' 
          }}
        >
          {error && (
            <div 
              style={{ 
                padding: '10px', 
                backgroundColor: '#fee2e2', 
                color: '#b91c1c',
                borderRadius: '4px',
                marginBottom: '12px',
                flexShrink: 0 
              }}
            >
              {error}
            </div>
          )}
          
          <div style={{ 
            marginBottom: '16px' 
          }}>
            <AceEditor
              ref={textAreaRef as any}
              mode="json"
              theme={isDarkTheme ? 'monokai' : lightCodeTheme}
              onChange={(value) => setJsonText(value)}
              value={jsonText}
              name="token-studio-editor"
              width="100%"
              height="400px"
              fontSize={14}
              showPrintMargin={false}
              showGutter={true}
              highlightActiveLine={true}
              editorProps={{ $blockScrolling: true }}
              setOptions={{
                useWorker: false,
                showLineNumbers: true,
                tabSize: 2
              }}
              style={{
                fontFamily: 'monospace',
                border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                borderRadius: '4px'
              }}
            />
          </div>
          
          <div 
            style={{ 
              display: 'flex', 
              justifyContent: 'space-between',
              borderTop: `1px solid ${isDarkTheme ? '#3C3C3C' : '#e5e7eb'}`,
              paddingTop: '16px',
              flexShrink: 0 
            }}
          >
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={onClose}
                style={{
                  padding: '8px 16px',
                  backgroundColor: 'transparent',
                  border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                  borderRadius: '4px',
                  color: isDarkTheme ? '#FFFFFF' : '#111827',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '500'
                }}
              >
                Cancel
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleCopyToClipboard}
                style={{
                  padding: '8px 16px',
                  backgroundColor: 'transparent',
                  border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                  borderRadius: '4px',
                  color: isDarkTheme ? '#FFFFFF' : '#111827',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '500'
                }}
              >
                {isCopied ? 'Copied!' : 'Copy'}
              </button>
              
              <button
                onClick={handleExportJSON}
                style={{
                  padding: '8px 16px',
                  backgroundColor: 'transparent',
                  border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                  borderRadius: '4px',
                  color: isDarkTheme ? '#FFFFFF' : '#111827',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '500'
                }}
              >
                Export JSON
              </button>
              
              <button
                onClick={handleApply}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#0c8ce9',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '500'
                }}
              >
                Apply to plugin
              </button>
            </div>
          </div>
        </div>
      </Modal>
      
      <ConfirmModal 
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={handleReset}
        title="Reset Plugin"
        message="Are you sure you want to reset the plugin? All your settings will be lost and the plugin will restart to the default state."
        confirmText="Reset"
        cancelText="Cancel"
        isDarkTheme={isDarkTheme}
      />
    </>
  );
};

export default TokenStudioModal; 