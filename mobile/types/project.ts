// types/project.ts — shape of /api/projects documents

export type ProjectStatus = 'active' | 'completed';

export type Project = {
  _id: string;
  title: string;
  clientName: string;
  amount: number;
  status: ProjectStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectInput = Pick<Project, 'title' | 'clientName' | 'amount' | 'status'>;
