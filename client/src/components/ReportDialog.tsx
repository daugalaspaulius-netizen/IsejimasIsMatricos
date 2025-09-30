import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Flag } from "lucide-react";

interface ReportDialogProps {
  contentType: string;
  contentId: string;
  trigger?: React.ReactNode;
}

export function ReportDialog({ contentType, contentId, trigger }: ReportDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const { toast } = useToast();

  const reportMutation = useMutation({
    mutationFn: async () => {
      if (!reason) throw new Error("Please select a reason");
      return apiRequest("POST", "/api/moderation/report", {
        contentType,
        contentId,
        reason,
        description,
      });
    },
    onSuccess: () => {
      toast({
        title: "Pranešimas išsiųstas / Report sent",
        description: "Dėkojame už pranešimą. Jį peržiūrės moderatoriai. / Thank you for your report. Moderators will review it.",
      });
      setOpen(false);
      setReason("");
      setDescription("");
    },
    onError: (error: any) => {
      toast({
        title: "Klaida / Error",
        description: error.message || "Nepavyko išsiųsti pranešimo / Failed to send report",
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="sm" data-testid={`button-report-${contentId}`}>
            <Flag className="h-4 w-4 mr-2" />
            Pranešti / Report
          </Button>
        )}
      </DialogTrigger>
      <DialogContent data-testid="dialog-report">
        <DialogHeader>
          <DialogTitle>Pranešti apie turinį / Report Content</DialogTitle>
          <DialogDescription>
            Pranešite apie netinkamą turinį. Moderatoriai jį peržiūrės. / Report inappropriate content.
            Moderators will review it.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="reason">Priežastis / Reason</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger id="reason" data-testid="select-reason">
                <SelectValue placeholder="Pasirinkite priežastį / Select a reason" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="spam" data-testid="option-spam">
                  Šlamštas / Spam
                </SelectItem>
                <SelectItem value="hate" data-testid="option-hate">
                  Neapykantos kalba / Hate speech
                </SelectItem>
                <SelectItem value="off-topic" data-testid="option-off-topic">
                  Ne tema / Off-topic
                </SelectItem>
                <SelectItem value="harassment" data-testid="option-harassment">
                  Priekabiavimas / Harassment
                </SelectItem>
                <SelectItem value="other" data-testid="option-other">
                  Kita / Other
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Aprašymas (neprivaloma) / Description (optional)</Label>
            <Textarea
              id="description"
              data-testid="textarea-description"
              placeholder="Papildomos detalės... / Additional details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            data-testid="button-cancel-report"
          >
            Atšaukti / Cancel
          </Button>
          <Button
            onClick={() => reportMutation.mutate()}
            disabled={reportMutation.isPending || !reason}
            data-testid="button-submit-report"
          >
            {reportMutation.isPending ? "Siunčiama... / Sending..." : "Siųsti / Send"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
