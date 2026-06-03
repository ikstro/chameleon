/// <reference types="@figma/plugin-typings" />

// Simplified version for debugging
figma.showUI(__html__, { width: 800, height: 800 });

// Sending a message to UI that the plugin has started
figma.ui.postMessage({ type: 'PLUGIN_LOADED', message: 'Plugin successfully started' });

// Function to convert RGB to HEX
function rgbToHex(r: number, g: number, b: number): string {
  const rHex = Math.round(r * 255).toString(16).padStart(2, '0');
  const gHex = Math.round(g * 255).toString(16).padStart(2, '0');
  const bHex = Math.round(b * 255).toString(16).padStart(2, '0');
  return `#${rHex}${gHex}${bHex}`;
}

// Types for the new Figma eyedropper API
type EyeDropperResult = { r: number; g: number; b: number } | null;

// Extending the Figma API interface for the eyedropper method
// Removing global extension that causes linter errors

// Types for Figma UI
interface FigmaUI {
  activateEyedropper(): Promise<{ r: number; g: number; b: number } | null>;
}

// Processing messages from UI
figma.ui.onmessage = async (msg) => {
  // Logging the received message
  console.log('code.ts: Received message from UI:', msg);

  // Checking if the message has a type
  if (!msg.type) {
    return;
  }

  // Message about the start of export
  if (msg.type === 'EXPORT_STARTED') {
    console.log('Received EXPORT_STARTED message, showing notification');
    figma.notify(msg.message || 'Starting to apply tokens...', { 
      timeout: 2000 
    });
    return;
  }
  
  // Special case for import completion notification
  if (msg.type === 'IMPORT_COMPLETED') {
    console.log('Received IMPORT_COMPLETED message, showing notification');
    figma.notify('Tokens successfully imported!', { timeout: 3000 });
    return;
  }
  
  // Special case for export completion notification
  if (msg.type === 'EXPORT_COMPLETED') {
    console.log('Received EXPORT_COMPLETED message, showing notification');
    figma.notify('Tokens successfully applied in Figma!', { timeout: 3000 });
    return;
  }
  
  if (msg.type === 'NOTIFY') {
    console.log('Received NOTIFY message:', msg.message);
    figma.notify(msg.message || 'Message from plugin', {
      timeout: msg.timeout || 2000
    });
    return;
  }
  
  if (msg.type === 'CLOSE_PLUGIN') {
    figma.closePlugin();
    return;
  }
  
  if (msg.type === 'THEME_CHANGED') {
    const themeName = msg.theme === 'dark' ? 'dark' : 'light';
    figma.notify(`Theme changed to ${themeName}`);
    return;
  }
  
  // Handler for resetting plugin data
  if (msg.type === 'RESET_PLUGIN_DATA') {
    console.log('Resetting plugin settings');
    figma.notify('Resetting all settings...', { timeout: 2000 });
    
    // Sending message back to UI to clear localStorage
    figma.ui.postMessage({ 
      type: 'CLEAR_LOCAL_STORAGE',
      message: 'Clearing local storage'
    });
    
    // Restarting plugin
    if (msg.shouldRestart) {
      figma.root.setRelaunchData({
        relaunch: '',
      });
      
      // Adding a delay before closing the plugin to allow UI to process messages
      setTimeout(() => {
        // Closing the plugin - it will be restarted by Figma automatically
        figma.closePlugin('Reset completed. Restarting plugin...');
      }, 500);
    }
  }
  
  // Getting current selection
  if (msg.type === 'GET_SELECTION') {
    const selection = figma.currentPage.selection;
    figma.ui.postMessage({
      type: 'SELECTION_RESULT',
      payload: selection.map(node => ({
        id: node.id,
        name: node.name,
        type: node.type
      }))
    });
  }
  
  // Creating a style
  if (msg.type === 'CREATE_STYLE') {
    try {
      const styleData = msg.payload;
      console.log('Creating style:', styleData);
      
      // Here should be the logic for creating a style
      // depending on the style type (color, text, etc.)
      
      figma.notify('Style successfully created', { timeout: 2000 });
    } catch (error) {
      console.error('Error creating style:', error);
      figma.notify('Error creating style', { error: true });
    }
  }
  
  // Getting variable collections from Figma
  if (msg.type === 'GET_FIGMA_COLLECTIONS') {
    try {
      // Getting all local variable collections
      const collections = await figma.variables.getLocalVariableCollectionsAsync();
      const allVariables = await figma.variables.getLocalVariablesAsync();
      
      // Forming structure to send to UI
      const collectionsData = collections.map(collection => {
        // Counting variables in the collection
        const variablesCount = allVariables.filter(
          variable => variable.variableCollectionId === collection.id
        ).length;
        
        // Getting mode names
        const modeNames = collection.modes.map(mode => mode.name);
        
        return {
          id: collection.id,
          name: collection.name,
          variablesCount: variablesCount,
          modes: modeNames
        };
      });
      
      // Sending data to UI
      figma.ui.postMessage({ 
        type: 'FIGMA_COLLECTIONS_RESULT', 
        collections: collectionsData 
      });
    } catch (error) {
      console.error('Error getting collections:', error);
      figma.ui.postMessage({ 
        type: 'FIGMA_COLLECTIONS_ERROR', 
        message: 'Failed to get variable collections' 
      });
    }
  }
  
  // Importing a variable collection from Figma
  if (msg.type === 'IMPORT_FIGMA_COLLECTION') {
    try {
      const collectionId = msg.collectionId;
      
      // Getting variable collection by ID
      const collection = figma.variables.getVariableCollectionById(collectionId);
      
      if (!collection) {
        throw new Error(`Collection with ID ${collectionId} not found`);
      }
      
      // Getting variables for this collection
      const allVariables = await figma.variables.getLocalVariablesAsync();
      const variables = allVariables.filter(
        (variable: Variable) => variable.variableCollectionId === collectionId
      );
      
      // Detecting A11Y mode from metadata or variables
      let a11yMode = false;
      
      // Trying to find information about A11Y mode in:
      // 1. Collection name (added for debugging simplicity)
      if (collection.name.toLowerCase().includes('a11y')) {
        a11yMode = true;
      }
      
      // 2. In collection variables that may contain metadata
      for (const variable of variables) {
        if (variable.name.includes('a11y') || variable.description?.includes('a11y')) {
          a11yMode = true;
          break;
        }
      }
      
      // 3. Checking document edits or mode names for A11Y information
      for (const mode of collection.modes) {
        if (mode.name.toLowerCase().includes('a11y')) {
          a11yMode = true;
          break;
        }
      }
      
      // Creating data structure in @figma-native-variables-2025-04-21.json format
      const exportData: {
        id: string;
        name: string;
        modes: Record<string, string>;
        variables: Array<{
          id: string;
          name: string;
          resolvedType: VariableResolvedDataType;
          valuesByMode: { [modeId: string]: VariableValue };
          scopes?: VariableScope[];
          codeSyntax?: { [key: string]: any };
        }>;
        exportDate: string;
        metadata: {
          version: string;
          exportType: string;
          a11yMode?: boolean; // Adding information about A11Y mode
        };
      } = {
        id: collection.id,
        name: collection.name,
        modes: {},
        variables: [],
        exportDate: new Date().toISOString(),
        metadata: {
          version: "1.0",
          exportType: "figma-variables",
          a11yMode: a11yMode // Including information about A11Y mode
        }
      };
      
      // Adding mode information in {modeId: modeName} format
      collection.modes.forEach(mode => {
        exportData.modes[mode.modeId] = mode.name;
      });
      
      // Adding variables without converting their values
      exportData.variables = variables.map(variable => {
        return {
          id: variable.id,
          name: variable.name,
          resolvedType: variable.resolvedType,
          valuesByMode: variable.valuesByMode,
          scopes: variable.scopes,
          codeSyntax: variable.codeSyntax
        };
      });
      
      // Sending "raw" data to UI
      figma.ui.postMessage({ 
        type: 'FIGMA_COLLECTION_IMPORTED', 
        data: exportData 
      });
      
      figma.notify(`Collection "${collection.name}" successfully obtained`);
    } catch (error) {
      console.error('Error importing collection:', error);
      figma.ui.postMessage({ 
        type: 'FIGMA_COLLECTION_IMPORT_ERROR', 
        message: error instanceof Error ? error.message : 'Failed to import collection' 
      });
      
      figma.notify('Error getting collection', { error: true });
    }
  }
}; 