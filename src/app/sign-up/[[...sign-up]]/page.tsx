import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
    return (
        <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                {/* Branding */}
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent mb-2">
                        Aurion Studio
                    </h1>
                    <p className="text-gray-400 text-sm">
                        Create your account and start making videos
                    </p>
                </div>

                {/* Clerk Sign Up Component */}
                <SignUp
                    appearance={{
                        elements: {
                            rootBox: "mx-auto",
                            card: "bg-[#141414] border border-[#1f1f1f] shadow-2xl",
                            headerTitle: "text-white",
                            headerSubtitle: "text-gray-400",
                            socialButtonsBlockButton:
                                "bg-white hover:bg-gray-100 text-black border-0",
                            socialButtonsBlockButtonText: "font-semibold",
                            formButtonPrimary:
                                "bg-purple-600 hover:bg-purple-500 text-white",
                            footerActionLink: "text-purple-400 hover:text-purple-300",
                            identityPreviewText: "text-white",
                            identityPreviewEditButton: "text-purple-400",
                            formFieldInput:
                                "bg-[#1a1a1a] border-gray-700 text-white focus:border-purple-500",
                            formFieldLabel: "text-gray-300",
                            dividerLine: "bg-gray-700",
                            dividerText: "text-gray-500",
                        }
                    }}
                    redirectUrl="/"
                />
            </div>
        </div>
    )
}
