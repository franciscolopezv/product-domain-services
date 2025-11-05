export class Logger {
  private component: string;

  constructor(component: string) {
    this.component = component;
  }

  private log(level: string, message: string, meta?: any): void {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      component: this.component,
      message,
      ...meta
    };

    console.log(JSON.stringify(logEntry));
  }

  info(message: string, meta?: any): void {
    this.log('INFO', message, meta);
  }

  warn(message: string, meta?: any): void {
    this.log('WARN', message, meta);
  }

  error(message: string, meta?: any): void {
    this.log('ERROR', message, meta);
  }

  debug(message: string, meta?: any): void {
    if (process.env.LOG_LEVEL === 'debug' || process.env.NODE_ENV === 'development') {
      this.log('DEBUG', message, meta);
    }
  }
}