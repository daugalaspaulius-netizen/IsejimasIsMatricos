import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sidebar } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/lib/languageContext";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { avatarStorage, validateImageFile } from "@/lib/storage-utils";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { 
  User, 
  Upload,
  Copy,
  CheckCircle,
  Trophy,
  Star,
  Languages as LanguagesIcon
} from "lucide-react";

const profileFormSchema = z.object({
  displayName: z.string().min(2, "Name must be at least 2 characters").optional(),
});

type ProfileFormData = z.infer<typeof profileFormSchema>;

export default function Account() {
  const { user, profile, refreshProfile } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      displayName: profile?.displayName || "",
    },
  });

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      return apiRequest("PATCH", "/api/profile", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      refreshProfile();
      toast({
        title: t('account.changesSaved'),
        description: t('account.profileUpdated'),
      });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error'),
        description: error.message || "Failed to update profile",
        variant: "destructive"
      });
    }
  });

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to view your account.</p>
      </div>
    );
  }

  const referralCode = (profile as any).referralCode || user.id;
  const inviteLink = `${window.location.origin}/?ref=${referralCode}`;

  const copyInviteLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    toast({
      title: t('account.linkCopied'),
      description: t('account.linkCopied'),
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      toast({
        title: "Invalid File",
        description: validation.error || "Invalid image file",
        variant: "destructive"
      });
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload to Supabase
    setIsUploadingAvatar(true);
    try {
      const uploadResult = await avatarStorage.upload(user.id, file);
      
      if (uploadResult.error) {
        throw uploadResult.error;
      }

      // Update profile with avatar URL
      await apiRequest("PATCH", "/api/profile", {
        avatarUrl: uploadResult.url
      });

      await refreshProfile();
      
      // Clear preview after successful upload so it uses the persisted URL
      setAvatarPreview(null);

      toast({
        title: t('account.avatarUploaded'),
        description: t('account.avatarUpdated'),
      });
    } catch (error: any) {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload avatar",
        variant: "destructive"
      });
      setAvatarPreview(null);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const onSubmit = async (data: ProfileFormData) => {
    await updateProfileMutation.mutateAsync(data);
  };

  const toggleLanguage = () => {
    const newLang = language === 'en' ? 'lt' : 'en';
    setLanguage(newLang);
  };

  const getLevelBadgeColor = (level: number) => {
    if (level >= 10) return "bg-gradient-to-r from-yellow-500 to-amber-600";
    if (level >= 7) return "bg-gradient-to-r from-purple-500 to-pink-600";
    if (level >= 5) return "bg-gradient-to-r from-blue-500 to-cyan-600";
    if (level >= 3) return "bg-gradient-to-r from-green-500 to-emerald-600";
    return "bg-gradient-to-r from-gray-500 to-slate-600";
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          <div>
            <h1 className="text-3xl font-bold mb-2" data-testid="heading-account">
              {t('account.title')}
            </h1>
            <p className="text-muted-foreground">
              Manage your profile, avatar, and settings
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Avatar & Level Section */}
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle>{t('account.avatar')}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center space-y-4">
                <div className="relative">
                  <Avatar className="h-32 w-32 border-4 border-primary">
                    <AvatarImage 
                      src={avatarPreview || (profile as any).avatarUrl || undefined} 
                      alt={profile.displayName || user.email}
                    />
                    <AvatarFallback className="text-2xl">
                      {(profile.displayName || user.email || "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  
                  {/* Level Badge Overlay */}
                  <div 
                    className={`absolute -top-2 -right-2 ${getLevelBadgeColor((profile as any).level || 1)} text-white rounded-full h-12 w-12 flex items-center justify-center font-bold shadow-lg border-2 border-background`}
                    data-testid="badge-level"
                  >
                    <div className="text-center">
                      <div className="text-xs">LVL</div>
                      <div className="text-lg leading-none">{(profile as any).level || 1}</div>
                    </div>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                  data-testid="input-avatar-file"
                />

                <Button
                  onClick={handleAvatarClick}
                  disabled={isUploadingAvatar}
                  variant="outline"
                  className="w-full"
                  data-testid="button-upload-avatar"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {isUploadingAvatar ? t('account.uploadingAvatar') : t('account.changePhoto')}
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  {t('account.maxFileSize')}
                </p>

                {/* Stats Badges */}
                <div className="w-full space-y-2 pt-4 border-t">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-2">
                      <Trophy className="h-4 w-4" />
                      {t('account.points')}
                    </span>
                    <span className="font-bold text-primary" data-testid="text-total-points">
                      {(profile as any).points || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      {t('account.votesCast')}
                    </span>
                    <span className="font-bold" data-testid="text-votes-cast">
                      {(profile as any).votesCast || 0}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Profile Information */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Profile Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div>
                      <Label>Email</Label>
                      <Input 
                        value={user.email} 
                        disabled 
                        data-testid="input-email"
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="displayName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('account.displayName')}</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="Your display name"
                              data-testid="input-display-name"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div>
                      <Label>{t('account.language')}</Label>
                      <div className="mt-2">
                        <Button
                          type="button"
                          onClick={toggleLanguage}
                          variant="outline"
                          className="w-full justify-start"
                          data-testid="button-toggle-language"
                        >
                          <LanguagesIcon className="h-4 w-4 mr-2" />
                          {language === 'en' ? 'English' : 'Lietuvių'}
                          <span className="ml-auto text-xs text-muted-foreground">
                            Switch to {language === 'en' ? 'LT' : 'EN'}
                          </span>
                        </Button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={updateProfileMutation.isPending}
                      className="w-full"
                      data-testid="button-save-changes"
                    >
                      {updateProfileMutation.isPending ? t('account.savingChanges') : t('account.saveChanges')}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>

          {/* Referral Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-5 w-5" />
                {t('account.inviteLink')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Share your referral link to invite friends and earn bonus points!
              </p>
              
              <div>
                <Label htmlFor="referral-code">{t('account.referralCode')}</Label>
                <div className="flex items-center space-x-2 mt-2">
                  <Input
                    id="referral-code"
                    value={referralCode}
                    readOnly
                    className="font-mono"
                    data-testid="input-referral-code"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="invite-link">{t('account.inviteLink')}</Label>
                <div className="flex items-center space-x-2 mt-2">
                  <Input
                    id="invite-link"
                    value={inviteLink}
                    readOnly
                    className="font-mono text-sm"
                    data-testid="input-invite-link"
                  />
                  <Button
                    onClick={copyInviteLink}
                    variant="outline"
                    className="flex-shrink-0"
                    data-testid="button-copy-link"
                  >
                    {copied ? (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        {t('account.linkCopied')}
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-2" />
                        {t('account.copyLink')}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
