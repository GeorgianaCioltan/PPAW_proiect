export interface IInscriereAccessor {
  getAll(): Promise<any[]>;
  getCreateOptions(): Promise<{ utilizatori: any[]; turnee: any[] }>;
  addEntity(data: any): Promise<any>;
}
