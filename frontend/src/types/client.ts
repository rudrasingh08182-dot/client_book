export type ClientStatus =
  | "New"
  | "Pending"
  | "Contacted"
  | "Interested"
  | "Follow-up"
  | "Converted"
  | "Rejected";

export interface Client {
  id: string;

  businessName: string;
  website: string;
  country: string;
  city: string;
  industry: string;
  companySize: string;
  address: string;

  businessLinkedIn: string;

  contactPerson: string;
  jobTitle: string;
  email: string;
  phone: string;
  personalLinkedIn: string;

  source: string;
  project: string;
  dateCollected: string;

  status: ClientStatus;
  followUpDate: string;

  rejectionReason: string;
  rejectionDate: string;

  notes: string;

  // added for lead management / Excel import
  state?: string;
  clientRequirement?: string;
  followUpRequired?: boolean;
  importId?: string | null;

  archived: boolean;
  deleted: boolean;

  createdAt: string;
  updatedAt: string;
}

export type ClientFormData = Omit<
  Client,
  | "id"
  | "createdAt"
  | "updatedAt"
  | "archived"
  | "deleted"
>;

export const CLIENT_STATUSES: ClientStatus[] = [
  "New",
  "Pending",
  "Contacted",
  "Interested",
  "Follow-up",
  "Converted",
  "Rejected",
];

export const EMPTY_CLIENT: ClientFormData = {
  businessName: "",
  website: "",
  country: "",
  city: "",
  industry: "",
  companySize: "",
  address: "",
  businessLinkedIn: "",
  contactPerson: "",
  jobTitle: "",
  email: "",
  phone: "",
  personalLinkedIn: "",
  source: "",
  project: "",
  dateCollected: new Date().toISOString().slice(0, 10),
  status: "New",
  followUpDate: "",
  rejectionReason: "",
  rejectionDate: "",
  notes: "",
};