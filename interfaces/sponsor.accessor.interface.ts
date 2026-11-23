export interface ISponsorAccessor {
  getAll(): Promise<any[]>;
  getById(id: number): Promise<any | null>;
  getDeleted(): Promise<any[]>;
  addEntity(data: any): Promise<any>;
  softDelete(id: number): Promise<any>;
  hardDelete(id: number): Promise<any>;
}
