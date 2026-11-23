export interface ITurneuAccessor {
  getAll(): Promise<any[]>;
  getById(id: number): Promise<any | null>;
  addEntity(data: any): Promise<any>;
  updateEntity(id: number, data: any): Promise<any>;
  softDelete(id: number): Promise<any>;
}
