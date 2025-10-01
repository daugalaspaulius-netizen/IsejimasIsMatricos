import { useLanguage } from "@/lib/languageContext";
import { Settings as SettingsIcon } from "lucide-react";

export default function Settings() {
  const { t } = useLanguage();

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <SettingsIcon className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold" data-testid="heading-settings">
            {t('nav.settings')}
          </h1>
        </div>
        
        <div className="bg-card rounded-lg border p-8 text-center">
          <SettingsIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold mb-2" data-testid="text-coming-soon">
            {t('settings.comingSoon')}
          </h2>
          <p className="text-muted-foreground" data-testid="text-settings-description">
            {t('settings.description')}
          </p>
        </div>
      </div>
    </div>
  );
}
