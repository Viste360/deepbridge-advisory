import { BriefcaseBusiness, Check, MessageSquare, UsersRound } from "lucide-react";
import { useLocale } from "../i18n";

export type EnquiryType = "client" | "consultant" | "general";

export function EnquiryChoice({ enquiryType, onTypeChange, disabled }: {
  enquiryType: EnquiryType;
  onTypeChange: (type: EnquiryType) => void;
  disabled: boolean;
}) {
  const { t } = useLocale();
  const choices = [
    { value: "client", label: t("Discuss a project", "Projekt besprechen", "Consultar un proyecto"), icon: BriefcaseBusiness },
    { value: "consultant", label: t("Join our network", "Netzwerk beitreten", "Unirse a nuestra red"), icon: UsersRound },
    { value: "general", label: t("General enquiry", "Allgemeine Anfrage", "Consulta general"), icon: MessageSquare },
  ] as const;

  return (
    <fieldset className="enquiry-choice">
      <legend>{t("How can we help?", "Wie können wir Sie unterstützen?", "¿Cómo podemos ayudarle?")}</legend>
      <div>
        {choices.map(({ value, label, icon: Icon }) => (
          <button
            id={`enquiry-type-${value}`}
            key={value}
            type="button"
            aria-pressed={enquiryType === value}
            disabled={disabled}
            onClick={() => onTypeChange(value)}
          >
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
            {enquiryType === value && <Check size={18} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
