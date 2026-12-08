import { Question } from "@/types/types";
import { handleError } from "./error";

export function questionValidation(question: Partial<Question>) {
    // Required fields
    if (!question.chapter || !question.difficulty || !question.topic || !question.topic || !question.question || !question.hint) {
        handleError(new Error("Invalid question"))
        return false;
    }

    // MCQ Type Check
    if (question.type === 'MCQ') {
        if (!question.correctAnswer && (!question.options || question.options.length <= 0)) {
            handleError(new Error("Invalid MCQ Question Options"))
            return false;
        }
    }

    // MSQ Type Check
    if (question.type === 'MSQ') {
        if ((!question.correctAnswer || question.correctAnswer.length <= 0) && (!question.options || question.options.length <= 0)) {
            handleError(new Error("Invalid MSQ Question Options"))
            return false;
        }
    }

    // Table Type Check
    if (question.type === 'Table') {
        if (!question.tableOptions || question.tableOptions.length < 2) {
            handleError(new Error("Invalid Table Question Options"))
            return false;
        }
    }

    // Answer
    if (question.type === 'Text') {
        if (!question.correctAnswer) {
            handleError(new Error("Invalid Text Question Options"))
            return false;
        }
    }

    if (question.type === 'Numerical') {
        const answer = String(question.correctAnswer ?? '');
        if (!answer || isNaN(parseFloat(answer))) {
            handleError(new Error("Invalid Numerical Question Answer"))
            return false;
        }
        if (question.decimalPrecision === undefined || question.decimalPrecision < 0) {
            handleError(new Error("Invalid Numerical Question Precision"))
            return false;
        }
    }

    return true;
}