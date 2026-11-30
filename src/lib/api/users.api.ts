import { apiClient } from "./client";
import { User } from "@/types";

export interface TeamUser extends User {
  isActive: boolean;
  lastLogin: string | null;
  createdAt: string;
}

export const usersApi = {
  list: async (): Promise<TeamUser[]> => {
    const { data } = await apiClient.get<{ data: { users: TeamUser[] } }>('/users');
    return data.data.users;
  },

  update: async (
    id: string,
    changes: { role?: User['role']; isActive?: boolean }
  ): Promise<TeamUser> => {
    const { data } = await apiClient.patch<{ data: { user: TeamUser } }>(`/users/${id}`, changes);
    return data.data.user;
  },

  /** Owner creates a staff account (does not log in as them) */
  create: async (input: {
    name: string;
    email: string;
    password: string;
    role: User['role'];
  }): Promise<void> => {
    await apiClient.post('/auth/register', input);
  },
};
