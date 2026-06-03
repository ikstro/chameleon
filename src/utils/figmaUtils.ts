import { PluginMessage } from '../types';

// Sending a message from UI to the plugin code
export const sendMessageToPlugin = (message: PluginMessage): void => {
  parent.postMessage({ pluginMessage: message }, '*');
};

// Listener for messages from the plugin code
export const listenToPluginMessages = (callback: (message: any) => void): void => {
  window.onmessage = (event) => {
    const message = event.data.pluginMessage;
    if (message) {
      callback(message);
    }
  };
};

// Getting current selection
export const getSelection = async (): Promise<any[]> => {
  return new Promise((resolve) => {
    sendMessageToPlugin({
      type: 'GET_SELECTION',
    });
    
    listenToPluginMessages((message) => {
      if (message.type === 'SELECTION_RESULT') {
        resolve(message.payload);
      }
    });
  });
};

// Creating a style
export const createStyle = async (styleData: any): Promise<void> => {
  sendMessageToPlugin({
    type: 'CREATE_STYLE',
    payload: styleData
  });
}; 