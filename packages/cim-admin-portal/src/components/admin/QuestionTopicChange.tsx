import { useState } from 'react';
import {
  Modal,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'cim-atoms';
import { Topic } from '@/types/types';

export default function QuestionTopicChange({
  topics,
  onClick,
}: {
  topics: Topic[];
  onClick: (topic: string) => void;
}) {
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Change Topic</Button>


      <Modal open={open} setOpen={setOpen} title="Change Topic">
        <Select onValueChange={setSelectedTopic}>
          <SelectTrigger className="w-full mb-4">
            <SelectValue placeholder="Select Topic" />
          </SelectTrigger>
          <SelectContent>
            {topics.map((topic) => (
              <SelectItem key={topic.id} value={topic.id}>
                {topic.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => onClick(selectedTopic)}>Change Topic</Button>
      </Modal>
    </>

  );
}
