import { Input, Label, Textarea, Button } from 'cim-atoms';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ContactDetails } from '@/components/ContactDetails';
import { toast } from 'sonner';
import { handleError } from '@/lib/error';
import Logo from '../assets/logo.png';
import { contactSchema } from '@/types/formSchema';
import { getDb } from '@/backend/db';

export function ContactSection() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(contactSchema),
  });

  const postMessage = async (values: any) => {
    try {
      const { database, collection, addDoc } = await getDb();
      await addDoc(collection(database, 'contacts'), values);
      reset();
      toast.success('Thanks, your message has been sent.');
    } catch (err) {
      handleError(err);
    }
  };

  return (
    <section id="contact" aria-labelledby="contact-heading" className="py-8 sm:py-12 scroll-mt-20">
      <div className="grid md:grid-cols-12 gap-8 lg:gap-12">
        {/* Contact details */}
        <div className="md:col-span-5">
          <img src={Logo} alt="Central Institute of Management" className="h-12 w-auto mb-4" />
          <p className="text-sm text-muted-foreground leading-relaxed mb-5 max-w-md">
            Central Institute of Management provides academic guidance and structured practice tests for
            NEET and JEE aspirants.
          </p>

          <ContactDetails className="" iconClass="h-5 w-5 text-primary" />
        </div>

        {/* Contact form */}
        <div className="md:col-span-7">
          <h2 id="contact-heading" className="text-lg font-bold mb-1">Send us a message</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Questions about the tests or coaching? We will get back to you.
          </p>

          <form onSubmit={handleSubmit(postMessage)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contact-name">Your name</Label>
                <Input id="contact-name" {...register('name')} autoComplete="name" className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-email">Email</Label>
                <Input
                  id="contact-email"
                  type="email"
                  {...register('email')}
                  autoComplete="email"
                  className="h-11"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contact-phone">Phone number</Label>
              <Input
                id="contact-phone"
                type="tel"
                inputMode="tel"
                {...register('contact')}
                autoComplete="tel"
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contact-message">Message</Label>
              <Textarea
                id="contact-message"
                {...register('message')}
                className="min-h-[100px] resize-none"
              />
            </div>

            <Button type="submit" loading={isSubmitting} className="h-11 w-full sm:w-auto px-8 font-semibold">
              Send message
            </Button>
          </form>
        </div>
      </div>

    </section>
  );
}
