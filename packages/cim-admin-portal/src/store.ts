import { Chapter, Topic } from './types/types.ts';

let chapter: Chapter;
let topic: Topic;

export const setChapter = (ch: Chapter) => { chapter = ch }
export const getChapter = () => chapter;

export const setTopic = (tp: Topic) => { topic = tp }
export const getTopic = () => topic;
