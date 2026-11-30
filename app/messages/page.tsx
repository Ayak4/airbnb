import getCurrentUser from "@/app/actions/getCurrentUser";
import MessagesClient from "./MessagesClient";

const MessagesPage = async () => {
  const currentUser = await getCurrentUser();

  return <MessagesClient currentUser={currentUser} />;
};

export default MessagesPage;
