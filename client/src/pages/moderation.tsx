import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, Eye, EyeOff, X } from "lucide-react";
import { format } from "date-fns";

export default function ModerationPage() {
  const { toast } = useToast();

  const { data: reports, isLoading } = useQuery({
    queryKey: ["/api/moderation/reports"],
  });

  const hideMutation = useMutation({
    mutationFn: async ({ contentType, contentId, reportId }: any) => {
      return apiRequest("POST", "/api/moderation/hide", { contentType, contentId, reportId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/moderation/reports"] });
      toast({
        title: "Turinys paslėptas / Content hidden",
        description: "Turinys sėkmingai paslėptas / Content has been hidden successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Klaida / Error",
        description: error.message || "Nepavyko paslėpti turinio / Failed to hide content",
        variant: "destructive",
      });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async (reportId: string) => {
      return apiRequest("POST", "/api/moderation/dismiss", { reportId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/moderation/reports"] });
      toast({
        title: "Pranešimas atmestas / Report dismissed",
        description: "Pranešimas sėkmingai atmestas / Report has been dismissed",
      });
    },
  });

  const unhideMutation = useMutation({
    mutationFn: async ({ contentType, contentId }: any) => {
      return apiRequest("POST", "/api/moderation/unhide", { contentType, contentId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/moderation/reports"] });
      toast({
        title: "Turinys atstatytas / Content unhidden",
        description: "Turinys sėkmingai atstatytas / Content has been restored",
      });
    },
  });

  const getReasonLabel = (reason: string) => {
    const labels: Record<string, string> = {
      spam: "Šlamštas / Spam",
      hate: "Neapykantos kalba / Hate speech",
      "off-topic": "Ne tema / Off-topic",
      harassment: "Priekabiavimas / Harassment",
      other: "Kita / Other",
    };
    return labels[reason] || reason;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      pending: "default",
      reviewed: "secondary",
      dismissed: "outline",
    };
    return (
      <Badge variant={variants[status] || "default"} data-testid={`badge-status-${status}`}>
        {status}
      </Badge>
    );
  };

  const allReports = Array.isArray(reports) ? reports : [];
  const pendingReports = allReports.filter((r: any) => r.status === "pending");
  const reviewedReports = allReports.filter((r: any) => r.status === "reviewed");
  const dismissedReports = allReports.filter((r: any) => r.status === "dismissed");

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2" data-testid="heading-moderation">
          Moderavimas / Moderation
        </h1>
        <p className="text-muted-foreground">
          Peržiūrėkite ir valdykite pranešimus apie turinį / Review and manage content reports
        </p>
      </div>

      {isLoading ? (
        <div className="text-center py-12" data-testid="loading-reports">
          Kraunama... / Loading...
        </div>
      ) : (
        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList data-testid="tabs-reports">
            <TabsTrigger value="pending" data-testid="tab-pending">
              Laukiantys ({pendingReports.length})
            </TabsTrigger>
            <TabsTrigger value="reviewed" data-testid="tab-reviewed">
              Peržiūrėti ({reviewedReports.length})
            </TabsTrigger>
            <TabsTrigger value="dismissed" data-testid="tab-dismissed">
              Atmesti ({dismissedReports.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-4">
            {pendingReports.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-muted-foreground" data-testid="text-no-pending">
                  Nėra laukiančių pranešimų / No pending reports
                </CardContent>
              </Card>
            ) : (
              pendingReports.map((report: any) => (
                <Card key={report.id} data-testid={`card-report-${report.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg mb-2">
                          {report.content_type} #{report.content_id}
                        </CardTitle>
                        <div className="space-y-1 text-sm text-muted-foreground">
                          <p data-testid={`text-reporter-${report.id}`}>
                            Pranešėjas / Reporter: {report.reporter_username}
                          </p>
                          <p data-testid={`text-date-${report.id}`}>
                            Data / Date: {format(new Date(report.created_at), "yyyy-MM-dd HH:mm")}
                          </p>
                        </div>
                      </div>
                      {getStatusBadge(report.status)}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <AlertCircle className="h-4 w-4 text-orange-500" />
                          <span className="font-medium" data-testid={`text-reason-${report.id}`}>
                            {getReasonLabel(report.reason)}
                          </span>
                        </div>
                        {report.description && (
                          <p className="text-sm text-muted-foreground pl-6" data-testid={`text-description-${report.id}`}>
                            {report.description}
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <Button
                          onClick={() =>
                            hideMutation.mutate({
                              contentType: report.content_type,
                              contentId: report.content_id,
                              reportId: report.id,
                            })
                          }
                          disabled={hideMutation.isPending}
                          variant="destructive"
                          size="sm"
                          data-testid={`button-hide-${report.id}`}
                        >
                          <EyeOff className="h-4 w-4 mr-2" />
                          Paslėpti / Hide
                        </Button>
                        <Button
                          onClick={() => dismissMutation.mutate(report.id)}
                          disabled={dismissMutation.isPending}
                          variant="outline"
                          size="sm"
                          data-testid={`button-dismiss-${report.id}`}
                        >
                          <X className="h-4 w-4 mr-2" />
                          Atmesti / Dismiss
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="reviewed" className="space-y-4">
            {reviewedReports.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-muted-foreground">
                  Nėra peržiūrėtų pranešimų / No reviewed reports
                </CardContent>
              </Card>
            ) : (
              reviewedReports.map((report: any) => (
                <Card key={report.id} data-testid={`card-reviewed-${report.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg mb-2">
                          {report.content_type} #{report.content_id}
                        </CardTitle>
                        <div className="space-y-1 text-sm text-muted-foreground">
                          <p>Pranešėjas / Reporter: {report.reporter_username}</p>
                          <p>Peržiūrėjo / Reviewed by: {report.reviewer_username}</p>
                          <p>Data / Date: {format(new Date(report.reviewed_at), "yyyy-MM-dd HH:mm")}</p>
                        </div>
                      </div>
                      {getStatusBadge(report.status)}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <AlertCircle className="h-4 w-4 text-orange-500" />
                          <span className="font-medium">{getReasonLabel(report.reason)}</span>
                        </div>
                        {report.description && (
                          <p className="text-sm text-muted-foreground pl-6">{report.description}</p>
                        )}
                      </div>

                      {report.content_hidden && (
                        <Button
                          onClick={() =>
                            unhideMutation.mutate({
                              contentType: report.content_type,
                              contentId: report.content_id,
                            })
                          }
                          disabled={unhideMutation.isPending}
                          variant="outline"
                          size="sm"
                          data-testid={`button-unhide-${report.id}`}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Atstatyti / Unhide
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="dismissed" className="space-y-4">
            {dismissedReports.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-muted-foreground">
                  Nėra atmestų pranešimų / No dismissed reports
                </CardContent>
              </Card>
            ) : (
              dismissedReports.map((report: any) => (
                <Card key={report.id} data-testid={`card-dismissed-${report.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg mb-2">
                          {report.content_type} #{report.content_id}
                        </CardTitle>
                        <div className="space-y-1 text-sm text-muted-foreground">
                          <p>Pranešėjas / Reporter: {report.reporter_username}</p>
                          <p>Atmetė / Dismissed by: {report.reviewer_username}</p>
                          <p>Data / Date: {format(new Date(report.reviewed_at), "yyyy-MM-dd HH:mm")}</p>
                        </div>
                      </div>
                      {getStatusBadge(report.status)}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-orange-500" />
                      <span className="font-medium">{getReasonLabel(report.reason)}</span>
                    </div>
                    {report.description && (
                      <p className="text-sm text-muted-foreground pl-6 mt-2">{report.description}</p>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
