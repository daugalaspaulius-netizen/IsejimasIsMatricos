import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/lib/languageContext";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { videoStorage, validateVideoFile } from "@/lib/storage-utils";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { 
  Upload, 
  Video, 
  Trash2,
  CheckCircle,
  XCircle
} from "lucide-react";
import { nanoid } from "nanoid";

const videoFormSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  pointsOnWatch: z.number().min(1).max(100),
  orderIndex: z.number().min(0),
  requiresLevel: z.number().min(0).max(10).optional(),
});

type VideoFormData = z.infer<typeof videoFormSchema>;

export default function AdminContent() {
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const form = useForm<VideoFormData>({
    resolver: zodResolver(videoFormSchema),
    defaultValues: {
      title: "",
      description: "",
      pointsOnWatch: 50,
      orderIndex: 0,
      requiresLevel: 0,
    },
  });

  // Fetch existing modules
  const { data: modules, isLoading } = useQuery({
    queryKey: ["/api/learning/modules"],
    enabled: !!user && profile?.role === "admin",
  });

  // Create module mutation
  const createModuleMutation = useMutation({
    mutationFn: async (data: { videoPath: string } & VideoFormData) => {
      return apiRequest("POST", "/api/learning/modules", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/learning/modules"] });
      toast({
        title: t('adminContent.videoUploaded'),
        description: t('adminContent.videoCreated'),
      });
      form.reset();
      setVideoFile(null);
    },
    onError: (error: any) => {
      toast({
        title: t('common.error'),
        description: error.message || "Failed to create module",
        variant: "destructive"
      });
    }
  });

  // Delete module mutation
  const deleteModuleMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/learning/modules/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/learning/modules"] });
      toast({
        title: "Module Deleted",
        description: "The learning module has been deleted.",
      });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error'),
        description: error.message || "Failed to delete module",
        variant: "destructive"
      });
    }
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateVideoFile(file);
    if (!validation.valid) {
      toast({
        title: "Invalid File",
        description: validation.error || "Invalid video file",
        variant: "destructive"
      });
      return;
    }

    setVideoFile(file);
  };

  const onSubmit = async (data: VideoFormData) => {
    if (!videoFile) {
      toast({
        title: t('common.error'),
        description: "Please select a video file",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);

    try {
      // Generate unique ID for video
      const videoId = nanoid();
      const extension = videoFile.name.split('.').pop() || 'mp4';
      
      // Upload video to Supabase Storage
      const uploadResult = await videoStorage.upload(videoId, videoFile);
      
      if (uploadResult.error) {
        throw uploadResult.error;
      }

      // Create module with video path
      await createModuleMutation.mutateAsync({
        ...data,
        videoPath: uploadResult.path,
      });
    } catch (error: any) {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload video",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Check if user is admin
  if (!user || profile?.role !== "admin") {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <Card>
          <CardContent className="p-6">
            <p>Access denied. Admin privileges required.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          <div>
            <h1 className="text-3xl font-bold mb-2" data-testid="heading-admin-content">
              {t('adminContent.title')}
            </h1>
            <p className="text-muted-foreground">
              Upload and manage learning video modules
            </p>
          </div>

          {/* Upload Form */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                {t('adminContent.uploadVideo')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('adminContent.videoTitle')}</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="Introduction to Collective Decision Making"
                            data-testid="input-video-title"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('adminContent.videoDescription')}</FormLabel>
                        <FormControl>
                          <Textarea 
                            {...field} 
                            placeholder="Learn the basics of collective decision making..."
                            rows={4}
                            data-testid="input-video-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="pointsOnWatch"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('adminContent.pointsOnWatch')}</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              type="number"
                              onChange={(e) => field.onChange(parseInt(e.target.value))}
                              data-testid="input-points"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="orderIndex"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('adminContent.orderIndex')}</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              type="number"
                              onChange={(e) => field.onChange(parseInt(e.target.value))}
                              data-testid="input-order"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="requiresLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Requires Level</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              type="number"
                              onChange={(e) => field.onChange(parseInt(e.target.value))}
                              data-testid="input-requires-level"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div>
                    <Label htmlFor="video-file">Video File</Label>
                    <div className="mt-2">
                      <Input
                        id="video-file"
                        type="file"
                        accept="video/mp4,video/webm"
                        onChange={handleFileChange}
                        data-testid="input-video-file"
                      />
                      <p className="text-sm text-muted-foreground mt-1">
                        {t('adminContent.maxVideoSize')}
                      </p>
                      {videoFile && (
                        <p className="text-sm text-primary mt-2">
                          Selected: {videoFile.name} ({(videoFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                      )}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isUploading || !videoFile}
                    className="w-full"
                    data-testid="button-create-module"
                  >
                    {isUploading ? t('adminContent.uploadingVideo') : t('adminContent.createModule')}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Existing Modules */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                {t('adminContent.modules')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-center text-muted-foreground py-8">{t('common.loading')}</p>
              ) : !modules || modules.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No learning modules yet. Upload one above!
                </p>
              ) : (
                <div className="space-y-4">
                  {modules.map((module: any) => (
                    <div
                      key={module.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                      data-testid={`module-${module.id}`}
                    >
                      <div className="flex-1">
                        <h3 className="font-semibold" data-testid={`text-module-title-${module.id}`}>
                          {module.title}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Order: {module.orderIndex} | Points: {module.pointsOnWatch} | 
                          Level: {module.requiresLevel || 0}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {module.videoPath}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {module.isActive ? (
                          <CheckCircle className="h-5 w-5 text-primary" />
                        ) : (
                          <XCircle className="h-5 w-5 text-muted-foreground" />
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteModuleMutation.mutate(module.id)}
                          data-testid={`button-delete-${module.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
