// Chameleon Figma Plugin
console.log('Plugin starting...');

// Show UI with theme settings
figma.showUI(__html__, {
  width: 656,
  height: 720
});

console.log('UI displayed');

// Handle messages from UI
figma.ui.onmessage = async (msg) => {
  console.log('Message received from UI:', msg.type);
  
  // Message about export start
  if (msg.type === 'EXPORT_STARTED') {
    console.log('Export start message received');
    figma.notify(msg.message || 'Starting to apply tokens...', { 
      timeout: 2000 
    });
    return;
  }
  
  // Message about export completion
  if (msg.type === 'EXPORT_COMPLETED') {
    console.log('Export completion message received');
    figma.notify('Tokens successfully exported!', { 
      timeout: 3000 
    });
    return;
  }
  
  // Message about import completion
  if (msg.type === 'IMPORT_COMPLETED') {
    console.log('Import completion message received');
    figma.notify('Tokens successfully imported!', { 
      timeout: 3000 
    });
    return;
  }
  
  // Generic notification message
  if (msg.type === 'NOTIFY') {
    console.log('Notification message received:', msg.message);
    figma.notify(msg.message, { 
      timeout: msg.timeout || 2000 
    });
    return;
  }
  
  // Resize plugin window to fit the current shade ramp (width driven by shade count)
  if (msg.type === 'RESIZE_WINDOW') {
    const width = Math.max(656, Math.min(800, Math.round(msg.width) || 656));
    figma.ui.resize(width, 720);
    return;
  }

  // Message to select first palette
  if (msg.type === 'SELECT_FIRST_PALETTE') {
    console.log('Message to select first palette received');
    // Forward message to UI
    figma.ui.postMessage({
      type: 'SELECT_FIRST_PALETTE'
    });
    return;
  }
  
  // Close plugin
  if (msg.type === 'CLOSE_PLUGIN') {
    // Check if plugin should be restarted
    if (msg.shouldRestart) {
      figma.notify('Restarting plugin...', { timeout: 2000 });
      // Proper way to restart plugin - use figma.root.setRelaunchData
      // Set restart flag and then close plugin
      figma.root.setRelaunchData({
        relaunch: '',
      });
      // Close plugin - it will be automatically restarted by Figma
      figma.closePlugin('Restarting plugin...');
    } else {
      figma.closePlugin();
    }
  }
  
  // Get variable collections from Figma
  if (msg.type === 'GET_FIGMA_COLLECTIONS') {
    try {
      console.log('Request received to get variable collections');
      
      // Get all local variable collections
      const collections = await figma.variables.getLocalVariableCollectionsAsync();
      const allVariables = await figma.variables.getLocalVariablesAsync();
      
      // Create array of data to send to UI
      const collectionsData = collections.map(collection => {
        // Get all variables in this collection
        const variables = allVariables.filter(
          v => v.variableCollectionId === collection.id
        );
        
        // Get mode names
        const modes = collection.modes.map(mode => mode.name);
        
        return {
          id: collection.id,
          name: collection.name,
          variablesCount: variables.length,
          modes: modes
        };
      });
      
      console.log('Sending collection data:', collectionsData);
      
      // Send data to UI
      figma.ui.postMessage({
        type: 'FIGMA_COLLECTIONS_RESULT',
        collections: collectionsData
      });
    } catch (error) {
      console.error('Error getting collections:', error);
      
      // Send error message
      figma.ui.postMessage({
        type: 'FIGMA_COLLECTIONS_ERROR',
        message: error.message || 'Failed to get variable collections'
      });
    }
  }
  
  // Apply tokens to Figma variables
  if (msg.type === 'EXPORT_TO_FIGMA') {
    try {
      console.log('Token export data received');
      
      // Check for required data
      if (!msg.variables) {
        console.error('Token data missing');
        figma.notify('Error: token data is missing', { error: true });
        return;
      }
      
      // Output information about received data
      console.log('Format:', msg.format || 'figma');
      console.log('Data size:', JSON.stringify(msg.variables).length);
      console.log('Data type:', typeof msg.variables);
      
      if (typeof msg.variables === 'object') {
        console.log('Keys in data:', Object.keys(msg.variables));
      }
      
      figma.notify('Starting to apply tokens...', { timeout: 2000 });
      
      // Apply tokens to Figma variables
      await applyTokensToFigma(msg.variables, msg.format);
      
      figma.notify('Tokens successfully applied in Figma!');
    } catch (error) {
      console.error('Error applying tokens:', error);
      
      // Show detailed error message
      figma.notify(`Error applying tokens: ${error.message}`, { 
        error: true,
        timeout: 10000 // Long display time for error
      });
      
      // In case of data format problems
      if (error.message.includes('format') || error.message.includes('data')) {
        figma.notify('Tip: try using Export JSON and load the file manually', { 
          timeout: 8000 
        });
      }
    }
  }
  
  // Handle message about import completion with forced A11Y recalculation
  if (msg.type === 'IMPORT_COMPLETE_REFRESH_UI') {
    console.log('Request received for final UI update after import', msg);
    
    // Send signal to UI for complete refresh
    figma.ui.postMessage({
      type: 'REFRESH_ALL_UI_COMPONENTS',
      timestamp: msg.timestamp || Date.now(),
      toggleSimulated: msg.toggleSimulated || false,
      forceA11yRecalculation: msg.forceA11yRecalculation || false
    });
    
    // Show notification about palette mode
    if (msg.a11yMode !== undefined) {
      const modeName = msg.a11yMode ? 'A11Y' : 'Base';
      const actionInfo = msg.forceA11yRecalculation ? ' (recalculated for A11Y mode)' : 
                         (msg.toggleSimulated ? ' (palette recalculation performed)' : '');
      figma.notify(`Import completed - mode: ${modeName}${actionInfo}`, { timeout: 3000 });
    } else {
      figma.notify('Import completed, palettes updated', { timeout: 2000 });
    }
  }
  
  // Import variable collection from Figma
  if (msg.type === 'IMPORT_FIGMA_COLLECTION') {
    try {
      console.log('Request received to import collection:', msg.collectionId);
      
      // Getting variable collection by ID
      const collections = await figma.variables.getLocalVariableCollectionsAsync();
      const collection = collections.find(c => c.id === msg.collectionId);
      
      if (!collection) {
        throw new Error('Collection not found');
      }
      
      // Get all variables in this collection
      const variables = await figma.variables.getLocalVariablesAsync()
        .then(allVariables => allVariables.filter(v => v.variableCollectionId === collection.id));
      
      // Determine maximum shade (for correct number of shades)
      let maxShadeNumber = 900; // Minimum 10 shades by default
      
      // Analyze variable names to determine maximum shade
      variables.forEach(variable => {
        const parts = variable.name.split('/');
        if (parts.length === 2) {
          const shadeName = parts[1];
          // Check if name is a number
          const shadeNumber = parseInt(shadeName, 10);
          if (!isNaN(shadeNumber) && shadeNumber > maxShadeNumber) {
            maxShadeNumber = shadeNumber;
          }
        }
      });
      
      // Determine shade count based on maximum shade
      let shadeCount = 10; // Default 10 shades (up to 900)
      
      if (maxShadeNumber > 900) {
        // If there are shades above 900, calculate total count
        // Shades 1000+ go with step 100, starting from 1000 (1000, 1100, 1200...)
        shadeCount = 10 + Math.ceil((maxShadeNumber - 900) / 100);
      }
      
      console.log(`Determined shade count: ${shadeCount} (maximum shade: ${maxShadeNumber})`);
      
      // Create data structure in format @figma-native-variables-2025-04-21.json
      const figmaVariablesExport = {
        id: collection.id,
        name: collection.name,
        modes: {},
        variables: [],
        exportDate: new Date().toISOString(),
        metadata: {
          version: "1.0",
          exportType: "figma-variables",
          originalStructure: {
            lightShadeCount: shadeCount,
            darkShadeCount: shadeCount,
            lightPaletteOrder: [],
            darkPaletteOrder: [],
            lightShadeOrders: {},
            darkShadeOrders: {}
          }
        }
      };
      
      // Add mode information
      collection.modes.forEach(mode => {
        figmaVariablesExport.modes[mode.modeId] = mode.name;
      });
      
      // Track palette order for saving in metadata
      const paletteNames = new Set();
      
      // Analyze variables to collect palette names
      variables.forEach(variable => {
        const parts = variable.name.split('/');
        if (parts.length === 2) {
          paletteNames.add(parts[0]);
        }
      });
      
      // Convert Set to array and save palette order
      figmaVariablesExport.metadata.originalStructure.lightPaletteOrder = Array.from(paletteNames);
      figmaVariablesExport.metadata.originalStructure.darkPaletteOrder = Array.from(paletteNames);
      
      console.log('Saved palette order:', figmaVariablesExport.metadata.originalStructure.lightPaletteOrder);
      
      // Map for storing ID of created variables (for aliases)
      const variableIdMap = {};
      
      // First fill map with existing variables from global collection
      // This allows semantic tokens to refer to globals
      const globalCollection = collections.find(c => c.name === collection.name);
      if (globalCollection) {
        const globalVars = variables.filter(v => v.variableCollectionId === globalCollection.id);
        globalVars.forEach(v => {
          // We use name as key for finding match when creating alias
          variableIdMap[v.name] = v.id;
        });
        console.log(`Loaded ${globalVars.length} variables from global collection for aliases`);
      }
      
      // Обрабатываем все переменные и добавляем их в экспорт
      // Add variables
      variables.forEach(variable => {
        try {
          // Special handling for palette_mode
          if (variable.name === 'palette_mode') {
            console.log(`Handling special variable: ${variable.name}`);
            
            // Create object for variable palette_mode
            const variableData = {
              id: variable.id,
              name: variable.name,
              type: 'STRING',
              resolvedType: 'STRING',
              valuesByMode: {},
              scopes: variable.scopes || [],
              description: "Palette mode setting (base/a11y)"
            };
            
            // Get values for each mode
            collection.modes.forEach(mode => {
              let value;
              if (variable.valuesByMode && variable.valuesByMode[mode.modeId]) {
                value = variable.valuesByMode[mode.modeId];
              } else if (variable.resolvedValuesByMode && 
                         variable.resolvedValuesByMode[mode.modeId] && 
                         variable.resolvedValuesByMode[mode.modeId].resolvedValue) {
                value = variable.resolvedValuesByMode[mode.modeId].resolvedValue;
              }
              
              if (value) {
                variableData.valuesByMode[mode.modeId] = value;
              }
            });
            
            // Add variable to array
            figmaVariablesExport.variables.push(variableData);
            console.log(`Added special variable: ${variable.name}`);
            return; // Skip standard processing
          }
          
          // Analyze variable name to determine palette and shade
          const parts = variable.name.split('/');
          if (parts.length !== 2) {
            console.warn(`Skipping variable with incorrect name format: ${variable.name}`);
            return;
          }
          
          const [paletteName, shadeName] = parts;
          
          // Determine if this is a base shade
          const isBase = (variable.description && 
                           variable.description.toLowerCase().includes('base'));
          
          // Create object for variable
          const variableData = {
            id: variable.id,
            name: variable.name,
            type: 'COLOR',
            resolvedType: variable.resolvedType,
            valuesByMode: {},
            scopes: variable.scopes,
            description: "",
            metadata: {
              isBase: isBase,
              paletteInfo: {
                lightIndex: 0,
                darkIndex: 0
              }
            }
          };
          
          // For each mode, get value and save original color
          let lightValue = null;
          let darkValue = null;
          
          collection.modes.forEach(mode => {
            let value;
            if (variable.valuesByMode && variable.valuesByMode[mode.modeId]) {
              value = variable.valuesByMode[mode.modeId];
            } else if (variable.resolvedValuesByMode && 
                      variable.resolvedValuesByMode[mode.modeId] && 
                      variable.resolvedValuesByMode[mode.modeId].resolvedValue) {
              value = variable.resolvedValuesByMode[mode.modeId].resolvedValue;
            }
            
            if (value) {
              variableData.valuesByMode[mode.modeId] = value;
              
              // Save HEX values for metadata
              if (value.r !== undefined && value.g !== undefined && value.b !== undefined) {
                const hex = rgbToHex(value.r, value.g, value.b);
                
                // Determine Light or Dark mode by name
                const modeName = mode.name.toLowerCase();
                if (modeName.includes('light')) {
                  lightValue = hex;
                } else if (modeName.includes('dark')) {
                  darkValue = hex;
                }
              }
            }
          });
          
          // Save original colors in metadata
          if (lightValue) {
            variableData.metadata.originalLightHex = lightValue;
          }
          if (darkValue) {
            variableData.metadata.originalDarkHex = darkValue;
          }
          
          // Add description for base color - only from light theme
          if (isBase && lightValue) {
            variableData.description = `Base: ${lightValue}`;
            console.log(`Set description for base color ${variable.name}: ${variableData.description}`);
          } else if (variable.description) {
            // Also save existing description if it exists
            variableData.description = variable.description;
            console.log(`Saved existing description for ${variable.name}: ${variableData.description}`);
          }
          
          // Add variable to array
          figmaVariablesExport.variables.push(variableData);
          
        } catch (error) {
          console.warn(`Failed to process variable ${variable.name}:`, error);
        }
      });
      
      // Before sending data, check and correct potential issues
      figmaVariablesExport.variables = figmaVariablesExport.variables.map(variableData => {
        // Ensure description is a string
        if (variableData.description === undefined || variableData.description === null) {
          variableData.description = "";
        }
        
        // Ensure we have correct variable type
        if (!variableData.type && variableData.resolvedType) {
          variableData.type = variableData.resolvedType;
        }
        
        return variableData;
      });
      
      console.log('Checking description in variables:');
      figmaVariablesExport.variables.forEach((variable, index) => {
        if (variable.description) {
          console.log(`${index}: ${variable.name} - description: "${variable.description}"`);
        }
      });
      
      console.log('Prepared token data:', figmaVariablesExport);
      
      // Send data to UI in Figma Variables format
      figma.ui.postMessage({
        type: 'FIGMA_COLLECTION_IMPORTED',
        data: figmaVariablesExport
      });
      
      return true;
    } catch (error) {
      console.error('Error importing collection:', error);
      
      // Send error message
      figma.ui.postMessage({
        type: 'FIGMA_COLLECTION_IMPORT_ERROR',
        message: error.message || 'Failed to import collection'
      });
    }
  }
};

// Function to apply tokens to Figma variables
async function applyTokensToFigma(tokensData, format) {
  try {
    console.log('Converting tokens to format compatible with Figma...');
    
    // Check and convert data if needed
    if (typeof tokensData === 'string') {
      tokensData = JSON.parse(tokensData);
    }
    
    // Get all local variable collections
    const existingCollections = await figma.variables.getLocalVariableCollectionsAsync();
    const existingVariables = await figma.variables.getLocalVariablesAsync();
    
    // Create or update collection
    let collection;
    const collectionName = tokensData.name || tokensData.collectionName || "Global Colors";
    let isNewCollection = false;
    
    collection = existingCollections.find(c => c.name === collectionName);
    if (!collection) {
      collection = figma.variables.createVariableCollection(collectionName);
      isNewCollection = true;
      console.log(`Created new collection: ${collectionName}`);
    } else {
      console.log(`Found existing collection: ${collectionName}`);
    }
    
    // Mode setup
    const modeIdsMap = {}; // For mapping ID from JSON to ID in Figma
    
    // Check modes in collection, need to rename/remove "Mode 1" when new collection
    let mode1 = null;
    if (isNewCollection && collection.modes.length > 0) {
      mode1 = collection.modes.find(m => m.name === "Mode 1");
    }
    
    // Handle existing modes
    collection.modes.forEach(mode => {
      modeIdsMap[mode.name] = mode.modeId;
    });
    
    // Check and create modes
    let firstModeName = null;
    if (tokensData.modes) {
      const modeEntries = Object.entries(tokensData.modes);
      if (modeEntries.length > 0) {
        firstModeName = modeEntries[0][1]; // First mode name
      }
      
      // If "Mode 1" exists and we have modes to create, rename it
      if (mode1 && firstModeName) {
        try {
          collection.renameMode(mode1.modeId, firstModeName);
          modeIdsMap[firstModeName] = mode1.modeId;
          console.log(`Renamed "Mode 1" to "${firstModeName}"`);
          
          // Remove first mode from creation list
          firstModeName = null;
        } catch (error) {
          console.error('Error renaming "Mode 1":', error);
        }
      }
      
      for (const [jsonModeId, modeName] of Object.entries(tokensData.modes)) {
        // Skip first mode if it was already created from "Mode 1"
        if (modeName === firstModeName && firstModeName === null) continue;
        
        // Check if mode already exists with this name
        if (!modeIdsMap[modeName] && collection.modes.length < 4) {
          collection.addMode(modeName);
          const newMode = collection.modes.find(m => m.name === modeName);
          if (newMode) {
            modeIdsMap[modeName] = newMode.modeId;
            console.log(`Created mode: ${modeName}`);
          }
        }
      }
    }
    
    // Map mode IDs from JSON to real IDs in Figma
    const jsonToFigmaModeMap = {};
    if (tokensData.modes) {
      for (const [jsonModeId, modeName] of Object.entries(tokensData.modes)) {
        if (modeIdsMap[modeName]) {
          jsonToFigmaModeMap[jsonModeId] = modeIdsMap[modeName];
        }
      }
    }
    
    // Map for storing ID of created variables (for aliases)
    const variableIdMap = {};
    
    // First fill map with existing variables from global collection
    // This allows semantic tokens to refer to globals
    const globalCollection = existingCollections.find(c => c.name === collectionName);
    if (globalCollection) {
      const globalVars = existingVariables.filter(v => v.variableCollectionId === globalCollection.id);
      globalVars.forEach(v => {
        // We use name as key for finding match when creating alias
        variableIdMap[v.name] = v.id;
      });
      console.log(`Loaded ${globalVars.length} variables from global collection for aliases`);
    }
    
    // Create or update variables
    if (tokensData.variables && Array.isArray(tokensData.variables)) {
      // Sort variables so we first create all base colors
      const sortedVariables = [...tokensData.variables].sort((a, b) => {
        // Priority for variables without aliases
        const aHasAlias = Object.values(a.valuesByMode || {}).some(v => v.type === 'VARIABLE_ALIAS');
        const bHasAlias = Object.values(b.valuesByMode || {}).some(v => v.type === 'VARIABLE_ALIAS');
        return aHasAlias ? 1 : (bHasAlias ? -1 : 0);
      });
      
      // First create all variables without aliases
      for (const varData of sortedVariables) {
        const variableName = varData.name;
        
        // Проверка на существование переменной с таким именем
        let variable = existingVariables.find(v => 
          v.name === variableName && 
          v.variableCollectionId === collection.id
        );
        
        // Логируем, если нашли существующую переменную
        if (variable) {
          console.log(`Variable already exists: ${variableName}, reusing existing variable`);
        }
        
        // Determine if the variable is a base color
        const isBase = (varData.metadata && varData.metadata.isBase === true) || 
                      (varData.description && varData.description.includes('Base:'));
        
        // Format description based on whether it's a base color or not
        let description = '';
        
        // Get the HEX color value either from metadata or variable values
        let hexColor = null;
        
        // First check light theme metadata
        if (varData.metadata && varData.metadata.originalLightHex) {
          hexColor = varData.metadata.originalLightHex;
        }
        
        // If not in metadata, try to get from values for Light mode
        if (!hexColor && varData.valuesByMode) {
          // Try to find Light mode
          let lightModeId = null;
          for (const [modeId, modeName] of Object.entries(tokensData.modes || {})) {
            if (typeof modeName === 'string' && modeName.toLowerCase().includes('light')) {
              lightModeId = modeId;
              break;
            }
          }
          
          // If we found Light mode, take value from it
          if (lightModeId && varData.valuesByMode[lightModeId]) {
            const value = varData.valuesByMode[lightModeId];
            if (value && typeof value === 'object' && 'r' in value && 'g' in value && 'b' in value) {
              const r = Math.round(value.r * 255).toString(16).padStart(2, '0');
              const g = Math.round(value.g * 255).toString(16).padStart(2, '0');
              const b = Math.round(value.b * 255).toString(16).padStart(2, '0');
              hexColor = `#${r}${g}${b}`;
            }
          } else {
            // If didn't find Light, take the first available mode
            const firstModeId = Object.keys(varData.valuesByMode)[0];
            if (firstModeId) {
              const value = varData.valuesByMode[firstModeId];
              if (value && typeof value === 'object' && 'r' in value && 'g' in value && 'b' in value) {
                const r = Math.round(value.r * 255).toString(16).padStart(2, '0');
                const g = Math.round(value.g * 255).toString(16).padStart(2, '0');
                const b = Math.round(value.b * 255).toString(16).padStart(2, '0');
                hexColor = `#${r}${g}${b}`;
              }
            }
          }
        }
        
        // Set description based on whether it's a base color and if we have a HEX value
        if (hexColor) {
          if (isBase) {
            // For base colors, use "Base: #HEX" format
            description = `Base: ${hexColor}`;
          } else {
            // For non-base colors, just use the HEX value
            description = hexColor;
          }
        }
        
        if (!variable) {
          try {
            // Дополнительная проверка на дублирование переменных - получаем самые свежие переменные
            const freshVariables = await figma.variables.getLocalVariablesAsync();
            const existingDuplicate = freshVariables.find(v => 
              v.name === variableName && 
              v.variableCollectionId === collection.id
            );
            
            if (existingDuplicate) {
              console.log(`Found duplicate variable: ${variableName}, using existing instead of creating new`);
              variable = existingDuplicate;
            } else {
              // Create a new variable
              variable = figma.variables.createVariable(
                variableName,
                collection,
                varData.type || 'COLOR'
              );
              console.log(`Created variable: ${variableName}`);
            }
          } catch (error) {
            console.error(`Error creating variable ${variableName}:`, error);
            continue;
          }
        }
        
        // Save ID mapping for use in aliases
        variableIdMap[varData.id] = variable.id;
        // Also save mapping by name for aliases between collections
        variableIdMap[variableName] = variable.id;
        
        // Set variable description
        try {
          // Always set description, even if empty - this will clear any existing description
          variable.description = description;
          
          if (description) {
            console.log(`Set description for ${isBase ? 'base' : 'regular'} color ${variableName}: ${description}`);
          }
        } catch (error) {
          console.error(`Error setting description for ${variableName}:`, error);
        }
        
        // Set values for each mode
        for (const [jsonModeId, value] of Object.entries(varData.valuesByMode)) {
          const figmaModeId = jsonToFigmaModeMap[jsonModeId];
          if (figmaModeId) {
            // Skip aliases at this stage
            if (value.type !== 'VARIABLE_ALIAS') {
              try {
                variable.setValueForMode(figmaModeId, value);
              } catch (error) {
                console.error(`Error setting value for ${variableName}:`, error);
              }
            }
          }
        }
      }
      
      // Now set all aliases
      for (const varData of sortedVariables) {
        if (!varData.valuesByMode) continue;
        
        // Попытка найти переменную сначала в списке существующих
        let variable = existingVariables.find(v => 
          v.name === varData.name && v.variableCollectionId === collection.id
        );
        
        // Если не нашли в существующих, пробуем получить по ID
        if (!variable && variableIdMap[varData.id]) {
          try {
            variable = await figma.variables.getVariableByIdAsync(variableIdMap[varData.id]);
          } catch (error) {
            console.error(`Error getting variable by ID ${varData.id}:`, error);
            continue;
          }
        }
        
        if (!variable) continue;
        
        // Set alias values for each mode
        for (const [jsonModeId, value] of Object.entries(varData.valuesByMode)) {
          const figmaModeId = jsonToFigmaModeMap[jsonModeId];
          if (figmaModeId && value.type === 'VARIABLE_ALIAS') {
            try {
              // Find Figma variable ID for alias
              let targetVarId = variableIdMap[value.id];
              
              // If not found by ID, try to find by name (for Global -> Semantic connection)
              if (!targetVarId && value.referencedVariable) {
                // If there is a path to the original variable in the format "global.primary.500"
                // Convert to Figma format "primary/500"
                const refPath = value.referencedVariable;
                if (refPath && refPath.startsWith('global.')) {
                  const parts = refPath.split('.');
                  if (parts.length === 3) {
                    const figmaVarName = `${parts[1]}/${parts[2]}`;
                    targetVarId = variableIdMap[figmaVarName];
                    console.log(`Found alias by variable name: ${figmaVarName} -> ${targetVarId}`);
                  }
                }
              }
              
              if (targetVarId) {
                // Create correct alias for Figma API
                const aliasValue = {
                  type: 'VARIABLE_ALIAS',
                  id: targetVarId
                };
                variable.setValueForMode(figmaModeId, aliasValue);
                console.log(`Set alias for ${variable.name}`);
              } else {
                console.warn(`Alias target not found: ${value.id} for ${variable.name}`);
                
                // Debugging data
                if (value.referencedVariable) {
                  console.log(`Variable reference: ${value.referencedVariable}`);
                }
              }
            } catch (error) {
              console.error(`Error setting alias for ${variable.name}:`, error);
            }
          }
        }
      }
    }
    
    return true;
  } catch (error) {
    console.error('An error occurred while applying tokens:', error);
    throw error;
  }
}

// Function to convert HEX color to RGB format for Figma API
function hexToRgbColor(value) {
  // Output full information about the received value for debugging
  console.log('Processing color value:', value, 'type:', typeof value);
  
  // If value is undefined or null
  if (value === undefined || value === null) {
    console.warn('Received empty value instead of color');
    return { r: 0, g: 0, b: 0 };
  }
  
  // If this is an alias to another variable, return it as is
  if (typeof value === 'object' && value !== null && value.type === 'VARIABLE_ALIAS') {
    console.log('Alias detected, returning as is:', value);
    return value;
  }
  
  // If value is already in RGB object format
  if (typeof value === 'object' && value !== null) {
    // Check for presence of r, g, b components
    if ('r' in value && 'g' in value && 'b' in value) {
      // Normalize values to 0-1 range
      const r = value.r <= 1 ? value.r : value.r / 255;
      const g = value.g <= 1 ? value.g : value.g / 255;
      const b = value.b <= 1 ? value.b : value.b / 255;
      
      // Check that values are in valid range
      if (isNaN(r) || isNaN(g) || isNaN(b)) {
        console.warn('RGB contains NaN values:', value);
        return { r: 0, g: 0, b: 0 };
      }
      
      return { r, g, b };
    }
    
    // If object has nested property valuesByMode, it's a Figma variable object
    if (value.resolvedValuesByMode) {
      console.log('Received Figma variable object, extracting value from first mode');
      // Take first mode from object
      const firstModeId = Object.keys(value.resolvedValuesByMode)[0];
      if (firstModeId) {
        const resolvedValue = value.resolvedValuesByMode[firstModeId].resolvedValue;
        if (resolvedValue && typeof resolvedValue === 'object' && 'r' in resolvedValue) {
          return {
            r: resolvedValue.r,
            g: resolvedValue.g,
            b: resolvedValue.b
          };
        }
      }
    }
    
    console.warn('Received object, but not RGB format:', value);
    return { r: 0.5, g: 0.5, b: 0.5 };
  }
  
  // If this is not a string, convert to string
  if (typeof value !== 'string') {
    console.warn('Received non-string value:', value);
    value = String(value);
  }
  
  // Process string value
  let hex = value.trim();
  
  // Check for short single values (likely an error)
  if (hex.length <= 2) {
    console.warn('Received too short value, does not look like HEX:', hex);
    return { r: 0.5, g: 0.5, b: 0.5 };
  }
  
  // If this is CSS color in rgb/rgba format
  if (hex.toLowerCase().startsWith('rgb')) {
    try {
      // Extract numbers from rgb(r, g, b) or rgba(r, g, b, a)
      const matches = hex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
      if (matches) {
        return {
          r: parseInt(matches[1], 10) / 255,
          g: parseInt(matches[2], 10) / 255,
          b: parseInt(matches[3], 10) / 255
        };
      }
    } catch (e) {
      console.warn('Error parsing RGB string:', hex, e);
    }
  }
  
  // If this is HEX with hash, remove it
  hex = hex.replace(/^#/, '');
  
  // Process only if string looks like HEX code
  // Check for valid HEX
  if (!/^[0-9A-Fa-f]{3,8}$/.test(hex)) {
    console.warn('Value does not look like a HEX code:', hex);
    return { r: 0.5, g: 0.5, b: 0.5 };
  }
  
  try {
    // Convert short form (e.g., F00) to full (FF0000)
    if (hex.length === 3) {
      hex = hex.split('').map(char => char + char).join('');
    }
    
    // If length is not 6 characters, it's likely an error
    if (hex.length !== 6) {
      console.warn('Incorrect HEX code length (should be 6 characters):', hex);
      // Convert to 6 characters by duplicating last digits or truncating
      hex = hex.length < 6 
        ? hex.padEnd(6, hex[hex.length - 1]) 
        : hex.substring(0, 6);
    }
    
    // Convert HEX to RGB in range 0 to 1 for Figma API
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    
    if (isNaN(r) || isNaN(g) || isNaN(b)) {
      console.warn('Error parsing HEX:', hex);
      return { r: 0.5, g: 0.5, b: 0.5 };
    }
    
    console.log(`Converting HEX ${hex} to RGB:`, { r, g, b });
    return { r, g, b };
  } catch (error) {
    console.warn('Error converting to RGB:', hex, error);
    return { r: 0.5, g: 0.5, b: 0.5 };
  }
}

// Function to convert RGB to HEX format
function rgbToHex(r, g, b) {
  // Convert from 0-1 range to 0-255
  const rInt = Math.round(r * 255);
  const gInt = Math.round(g * 255);
  const bInt = Math.round(b * 255);
  
  // Convert to HEX
  const hex = '#' + 
    (rInt | 1 << 8).toString(16).slice(1) + 
    (gInt | 1 << 8).toString(16).slice(1) + 
    (bInt | 1 << 8).toString(16).slice(1);
  
  return hex;
}