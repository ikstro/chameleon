/**
 * Сервис для работы с Figma API
 */

import React from 'react';

// Типы сообщений для обмена с Figma
export enum MessageType {
  NOTIFY = 'NOTIFY',
  CLOSE_PLUGIN = 'CLOSE_PLUGIN',
  EXPORT_TO_FIGMA = 'EXPORT_TO_FIGMA',
  PLUGIN_LOADED = 'PLUGIN_LOADED',
  THEME_CHANGED = 'THEME_CHANGED',
  GET_THEME = 'GET_THEME',
  CURRENT_THEME = 'CURRENT_THEME',
}

// Интерфейс сообщений для плагина
export interface PluginMessage {
  type: MessageType;
  [key: string]: any;
}

// Сервис для работы с Figma
class FigmaService {
  /**
   * Отправить сообщение в Figma плагин
   */
  public sendMessage(message: PluginMessage): void {
    parent.postMessage({ pluginMessage: message }, '*');
  }

  /**
   * Отправить уведомление в Figma
   */
  public notify(message: string, timeout: number = 2000): void {
    this.sendMessage({
      type: MessageType.NOTIFY,
      message,
      timeout
    });
  }

  /**
   * Закрыть плагин
   */
  public closePlugin(): void {
    this.sendMessage({ type: MessageType.CLOSE_PLUGIN });
  }

  /**
   * Экспортировать токены в Figma
   */
  public exportToFigma(tokens: any): void {
    this.sendMessage({
      type: MessageType.EXPORT_TO_FIGMA,
      tokens,
    });
  }

  /**
   * Запросить текущую тему
   */
  public getTheme(): void {
    this.sendMessage({ type: MessageType.GET_THEME });
  }

  /**
   * Настроить слушателя сообщений от Figma
   */
  public setupMessageListener(callback: (msg: any) => void): () => void {
    const listener = (event: MessageEvent) => {
      if (event.data.pluginMessage) {
        callback(event.data.pluginMessage);
      }
    };
    
    window.addEventListener('message', listener);
    
    // Возвращаем функцию для удаления слушателя
    return () => window.removeEventListener('message', listener);
  }
}

// Экспортируем единственный экземпляр сервиса
export const figmaService = new FigmaService();
export default figmaService; 