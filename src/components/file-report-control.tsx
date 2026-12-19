"use client";
import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { adminRevokePublicLinks, dismissFileReport, reportFile, setFileQuarantine } from "@/app/actions/files";
import { Button, Textarea } from "@/components/ui";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NavTooltip } from "@/components/nav-tooltip";

export function FileReportControl({fileId}:{fileId:number}) {
 const [open,setOpen]=useState(false),[reason,setReason]=useState("");
 const [message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
 const [pending,startTransition]=useTransition();
 const submit=()=>{
  setMessage(null);
  startTransition(async()=>{
   try{
    const result=await reportFile(fileId,reason);
    if(result.ok){setReason("");}
    setMessage({ok:result.ok,text:result.message??"Report unavailable. Try again later."});
   }catch{setMessage({ok:false,text:"Report unavailable. Try again later."});}
  });
 };
 return (
  <>
   {/* A single icon button keeps every action in the row aligned; the report
       form lives in a modal so opening it never reshapes the table row. */}
   <NavTooltip label="Report file" side="top">
    <button
     type="button"
     aria-label="Report file"
     aria-haspopup="dialog"
     onClick={()=>{setOpen(true);setMessage(null);}}
     className="inline-flex size-10 cursor-pointer pointer-coarse:size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
     data-testid={`button-report-${fileId}`}
    >
     <Flag className="size-5" />
    </button>
   </NavTooltip>
   <Dialog open={open} onOpenChange={setOpen}>
    <DialogContent
     className="sm:max-w-md"
     data-testid={`dialog-report-${fileId}`}
    >
     <DialogHeader>
      <DialogTitle>Report this file</DialogTitle>
      <DialogDescription>
       Describe the safety concern in 10–500 characters. An administrator will review your report.
      </DialogDescription>
     </DialogHeader>
     <form
      className="space-y-3"
      onSubmit={event=>{event.preventDefault();submit();}}
     >
      <label htmlFor={`file-report-${fileId}`} className="block text-sm font-medium">
       Safety concern
      </label>
      <Textarea
       id={`file-report-${fileId}`}
       value={reason}
       onChange={event=>setReason(event.target.value)}
       minLength={10}
       maxLength={500}
       required
       rows={4}
       disabled={pending}
       placeholder="What feels unsafe about this file?"
       data-testid={`input-report-reason-${fileId}`}
      />
      {message?(
       <p
        role={message.ok?"status":"alert"}
        className={`text-sm ${message.ok?"text-success-text":"text-danger-text"}`}
        data-testid="text-report-status"
       >
        {message.text}
       </p>
      ):null}
      <DialogFooter>
       <Button type="submit" disabled={pending} data-testid={`button-report-submit-${fileId}`}>
        Submit report
       </Button>
       <DialogClose asChild>
        <Button type="button" variant="outline">
         {message?.ok?"Done":"Cancel"}
        </Button>
       </DialogClose>
      </DialogFooter>
     </form>
    </DialogContent>
   </Dialog>
  </>
 );
}

export function FileModerationControl({fileId,quarantined}:{fileId:number;quarantined:boolean}) {
 const [message,setMessage]=useState("");const [pending,startTransition]=useTransition();
 return <div><Button variant="outline" size="sm" disabled={pending} onClick={()=>startTransition(async()=>{try{const result=await setFileQuarantine(fileId,!quarantined);setMessage(result.message??"");}catch{setMessage("Moderation unavailable.");}})}>{quarantined?"Lift quarantine":"Quarantine file"}</Button><p role="status" className="text-sm">{message}</p></div>;
}

/** Closes a false-alarm report as reviewed without quarantining the file (B-17). */
export function FileReportDismissControl({ fileId }: { fileId: number }) {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <Button
        variant="outline"
        size="sm"
        disabled={pending || done}
        onClick={() =>
          startTransition(async () => {
            try {
              const result = await dismissFileReport(fileId);
              setMessage(result.message ?? "");
              if (result.ok) setDone(true);
            } catch {
              setMessage("That did not work. Please try again.");
            }
          })
        }
        data-testid={`button-dismiss-report-${fileId}`}
      >
        Mark reviewed
      </Button>
      <p role="status" className="text-sm">{message}</p>
    </div>
  );
}

/** Turns off a reported file's public read-only link (WI-19 step 2); the file and its grants stay. */
export function AdminPublicLinkControl({ fileId }: { fileId: number }) {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <Button
        variant="danger-outline"
        size="sm"
        disabled={pending || done}
        onClick={() =>
          startTransition(async () => {
            try {
              const result = await adminRevokePublicLinks(fileId);
              setMessage(result.message ?? "");
              if (result.ok) setDone(true);
            } catch {
              setMessage("That did not work. Please try again.");
            }
          })
        }
        data-testid={`button-admin-revoke-public-link-${fileId}`}
      >
        Turn off public link
      </Button>
      <p role="status" className="text-sm">{message}</p>
    </div>
  );
}
