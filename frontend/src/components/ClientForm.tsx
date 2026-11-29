import { useState } from "react";

import {
  CLIENT_STATUSES,
  EMPTY_CLIENT,
  type ClientFormData,
} from "../types/client";

interface Props {
  initialData?: ClientFormData;
  onSubmit: (data: ClientFormData) => void;
  onCancel: () => void;
}

export default function ClientForm({
  initialData,
  onSubmit,
  onCancel,
}: Props) {
  const [form, setForm] = useState<ClientFormData>(
    initialData ?? { ...EMPTY_CLIENT }
  );

  const [error, setError] = useState("");

  // Update any field in the form
  function update<K extends keyof ClientFormData>(
    key: K,
    value: ClientFormData[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  // Validate and submit the form
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.businessName.trim()) {
      setError("Business name is required.");
      return;
    }

    if (
      form.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    onSubmit(form);
  }

  // Form fields
  const fields: {
    label: string;
    key: keyof ClientFormData;
    placeholder?: string;
    type?: string;
  }[] = [
    {
      label: "Business name *",
      key: "businessName",
      placeholder: "Company name",
    },
    {
      label: "Website",
      key: "website",
      placeholder: "https://example.com",
    },
    {
      label: "Country",
      key: "country",
      placeholder: "Country",
    },
    {
      label: "City",
      key: "city",
      placeholder: "City",
    },
    {
      label: "Industry",
      key: "industry",
      placeholder: "Industry / category",
    },
    {
      label: "Company size",
      key: "companySize",
      placeholder: "e.g. 1-10, 11-50",
    },
    {
      label: "Business address",
      key: "address",
      placeholder: "Company address",
    },
    {
      label: "Business LinkedIn",
      key: "businessLinkedIn",
      placeholder: "LinkedIn company URL",
    },
    {
      label: "Contact person",
      key: "contactPerson",
      placeholder: "Full name",
    },
    {
      label: "Job title",
      key: "jobTitle",
      placeholder: "Owner, Manager, CEO...",
    },
    {
      label: "Email",
      key: "email",
      placeholder: "contact@example.com",
      type: "email",
    },
    {
      label: "Phone / WhatsApp",
      key: "phone",
      placeholder: "Phone number",
    },
    {
      label: "Personal LinkedIn",
      key: "personalLinkedIn",
      placeholder: "Profile URL",
    },
    {
      label: "Source",
      key: "source",
      placeholder: "Google, LinkedIn, website...",
    },
    {
      label: "Project",
      key: "project",
      placeholder: "Project name",
    },
    {
      label: "Date collected",
      key: "dateCollected",
      type: "date",
    },
    {
      label: "Follow-up date",
      key: "followUpDate",
      type: "date",
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Validation error */}
      {error && (
        <div className="rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm text-black">
          {error}
        </div>
      )}

      {/* Business information */}
      <div>
        <h3 className="font-semibold">Business information</h3>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.slice(0, 8).map((field) => (
            <div key={field.key}>
              <label className="mb-1.5 block text-sm font-medium">
                {field.label}
              </label>

              <input
                className="input"
                type={field.type ?? "text"}
                placeholder={field.placeholder}
                value={form[field.key] as string}
                onChange={(e) =>
                  update(field.key, e.target.value)
                }
              />
            </div>
          ))}
        </div>
      </div>

      {/* Contact information */}
      <div>
        <h3 className="font-semibold">Contact information</h3>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.slice(8, 13).map((field) => (
            <div key={field.key}>
              <label className="mb-1.5 block text-sm font-medium">
                {field.label}
              </label>

              <input
                className="input"
                type={field.type ?? "text"}
                placeholder={field.placeholder}
                value={form[field.key] as string}
                onChange={(e) =>
                  update(field.key, e.target.value)
                }
              />
            </div>
          ))}
        </div>
      </div>

      {/* Research details */}
      <div>
        <h3 className="font-semibold">Research details</h3>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.slice(13).map((field) => (
            <div key={field.key}>
              <label className="mb-1.5 block text-sm font-medium">
                {field.label}
              </label>

              <input
                className="input"
                type={field.type ?? "text"}
                placeholder={field.placeholder}
                value={form[field.key] as string}
                onChange={(e) =>
                  update(field.key, e.target.value)
                }
              />
            </div>
          ))}

          {/* Client status */}
          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Status
            </label>

            <select
              className="input"
              value={form.status}
              onChange={(e) =>
                update(
                  "status",
                  e.target.value as ClientFormData["status"]
                )
              }
            >
              {CLIENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Rejection information */}
      {form.status === "Rejected" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Rejection reason
            </label>

            <input
              className="input"
              value={form.rejectionReason}
              onChange={(e) =>
                update("rejectionReason", e.target.value)
              }
              placeholder="Reason for rejection"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Rejection date
            </label>

            <input
              type="date"
              className="input"
              value={form.rejectionDate}
              onChange={(e) =>
                update("rejectionDate", e.target.value)
              }
            />
          </div>
        </div>
      )}

      {/* Notes */}
      <div>
        <label className="mb-1.5 block text-sm font-medium">
          Research notes
        </label>

        <textarea
          className="input min-h-32 resize-y"
          value={form.notes}
          onChange={(e) =>
            update("notes", e.target.value)
          }
          placeholder="Write your research notes here..."
        />
      </div>

      {/* Buttons */}
      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          className="btn-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>

        <button type="submit" className="btn-primary">
          Save client
        </button>
      </div>
    </form>
  );
}