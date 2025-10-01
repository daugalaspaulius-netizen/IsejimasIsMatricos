import { useLanguage } from "@/lib/languageContext";
import { MessageSquare } from "lucide-react";

export default function Community() {
  const { t } = useLanguage();

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <MessageSquare className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold" data-testid="heading-community">
            {t('nav.community')}
          </h1>
        </div>
        
        <div className="bg-card rounded-lg border p-8 text-center">
          <MessageSquare className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold mb-2" data-testid="text-coming-soon">
            {t('community.comingSoon')}
          </h2>
          <p className="text-muted-foreground" data-testid="text-community-description">
            {t('community.description')}
          </p>
        </div>
      </div>
    </div>
  );
}
