import type {
  Client,
  ClientFormData,
} from "../types/client";

import { createId } from "../utils/helpers";

function getStorageKey() {
  const session = localStorage.getItem("clientdesk_demo_session");

  if (session) {
    try {
      const user = JSON.parse(session);

      return `clientdesk_demo_clients_${user.id}`;
    } catch {
      // Fall back to default demo key
    }
  }

  return "clientdesk_demo_clients";
}

function readClients(): Client[] {
  try {
    const data = localStorage.getItem(getStorageKey());
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveClients(clients: Client[]) {
  localStorage.setItem(
    getStorageKey(),
    JSON.stringify(clients)
  );
}

export const clientService = {
  getAll(): Client[] {
    return readClients();
  },

  create(data: ClientFormData): Client {
    const now = new Date().toISOString();

    const client: Client = {
      ...data,
      id: createId(),
      createdAt: now,
      updatedAt: now,
      archived: false,
      deleted: false,
    };

    const clients = readClients();
    clients.unshift(client);

    saveClients(clients);

    return client;
  },

  update(id: string, data: ClientFormData) {
    const clients = readClients();

    const updated = clients.map((client) =>
      client.id === id
        ? {
            ...client,
            ...data,
            updatedAt: new Date().toISOString(),
          }
        : client
    );

    saveClients(updated);
  },

  softDelete(id: string) {
    const clients = readClients();

    saveClients(
      clients.map((client) =>
        client.id === id
          ? { ...client, deleted: true }
          : client
      )
    );
  },

  restore(id: string) {
    const clients = readClients();

    saveClients(
      clients.map((client) =>
        client.id === id
          ? { ...client, deleted: false }
          : client
      )
    );
  },

  permanentlyDelete(id: string) {
    saveClients(
      readClients().filter((client) => client.id !== id)
    );
  },

  archive(id: string) {
    saveClients(
      readClients().map((client) =>
        client.id === id
          ? { ...client, archived: true }
          : client
      )
    );
  },

  unarchive(id: string) {
    saveClients(
      readClients().map((client) =>
        client.id === id
          ? { ...client, archived: false }
          : client
      )
    );
  },

  clearDemoData() {
  localStorage.removeItem(getStorageKey());
},
};