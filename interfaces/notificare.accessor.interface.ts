export interface INotificareAccessor {
  getAll(): Promise<any[]>;
  count(): Promise<number>;
  addNotificare(titlu: string, mesaj: string): Promise<any>;
  hardDelete(id: number): Promise<any>;
}
