"use client";

import { AtSign } from "lucide-react";
import {
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "xanos/ui";

export default function SocialMentionsPage() {
  return (
    <Card>
      <CardContent className="py-14">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AtSign className="size-5" />
            </EmptyMedia>
            <EmptyTitle>No mentions yet</EmptyTitle>
            <EmptyDescription>
              When customers @mention or tag your connected Facebook or Instagram
              pages in posts and stories, they will appear here automatically.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </CardContent>
    </Card>
  );
}
